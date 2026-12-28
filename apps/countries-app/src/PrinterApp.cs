// IslamCountries.exe — standalone "طابعة خاصة" desktop renderer (Islam Arena)
// Renders http://localhost:8080/printer with WebView2 at a pixel-exact 1080x1920
// capture mode so TikTok LIVE Studio / OBS can capture the window directly.
// Build: tools\printer-app\build.ps1  (C# 5 compatible, .NET Framework 4.x, x64)

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using WinTimer = System.Windows.Forms.Timer;

namespace IslamArena
{
    internal static class Native
    {
        [DllImport("user32.dll")]
        public static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

        [DllImport("user32.dll")]
        public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        [DllImport("user32.dll")]
        public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        public static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool ReleaseCapture();

        [DllImport("user32.dll")]
        public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, IntPtr wParam, IntPtr lParam);
    }

    internal static class AppPaths
    {
        public static string ExeDir;
        public static string DataDir;
        public static string RuntimeDir;
        public static string LogDir;
        public static string AppLog;
        public static string BridgeLog;
        public static string ProjectRoot;
        private static readonly object LogLock = new object();

        public static void Setup()
        {
            ExeDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "IslamCountries");
            RuntimeDir = Path.Combine(DataDir, "runtime", "1.0.0");
            LogDir = Path.Combine(DataDir, "logs");
            AppLog = Path.Combine(LogDir, "app.log");
            BridgeLog = Path.Combine(LogDir, "bridge.log");
            Directory.CreateDirectory(RuntimeDir);
            Directory.CreateDirectory(LogDir);
            ProjectRoot = FindProjectRoot();
        }

        private static string FindProjectRoot()
        {
            List<string> cands = new List<string>();
            string env = Environment.GetEnvironmentVariable("ISLAM_ARENA_ROOT");
            if (!string.IsNullOrEmpty(env)) cands.Add(env);
            cands.Add(ExeDir);
            try
            {
                DirectoryInfo d = new DirectoryInfo(ExeDir);
                for (int i = 0; i < 6 && d != null; i++)
                {
                    d = d.Parent;
                    if (d != null) cands.Add(d.FullName);
                }
            }
            catch { }
            cands.Add(@"C:\Users\MSI\Documents\Default Project");
            foreach (string c in cands)
            {
                try
                {
                    if (c != null && File.Exists(Path.Combine(c, "tools", "bridge", "server.js"))) return c;
                }
                catch { }
            }
            return ExeDir;
        }

        public static void Log(string msg)
        {
            try
            {
                lock (LogLock)
                {
                    File.AppendAllText(AppLog, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff") + "  " + msg + "\r\n", Encoding.UTF8);
                }
            }
            catch { }
        }
    }

    internal static class Bootstrap
    {
        public static void EnableDpiAwareness()
        {
            try
            {
                // PER_MONITOR_AWARE_V2 = -4 ; fall back to system DPI aware
                if (!Native.SetProcessDpiAwarenessContext(new IntPtr(-4))) Native.SetProcessDPIAware();
            }
            catch
            {
                try { Native.SetProcessDPIAware(); } catch { }
            }
        }

        public static void Init()
        {
            AppPaths.Setup();
            Extract("IslamCountries.Resources.Microsoft.Web.WebView2.Core.dll", Path.Combine(AppPaths.RuntimeDir, "Microsoft.Web.WebView2.Core.dll"));
            Extract("IslamCountries.Resources.WebView2Loader.dll", Path.Combine(AppPaths.RuntimeDir, "WebView2Loader.dll"));
            Extract("IslamCountries.Resources.app.ico", Path.Combine(AppPaths.DataDir, "app.ico"));
            AppDomain.CurrentDomain.AssemblyResolve += Resolve;
        }

        private static void Extract(string resName, string dest)
        {
            try
            {
                using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName))
                {
                    if (s == null) return;
                    if (File.Exists(dest))
                    {
                        try { if (new FileInfo(dest).Length == s.Length) return; } catch { }
                    }
                    string tmp = dest + ".tmp";
                    using (FileStream fs = File.Create(tmp)) { s.CopyTo(fs); }
                    try
                    {
                        if (File.Exists(dest)) File.Delete(dest);
                        File.Move(tmp, dest);
                    }
                    catch
                    {
                        // destination may be locked by a running instance — reuse existing copy
                        try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
                    }
                }
            }
            catch (Exception ex) { AppPaths.Log("Extract " + resName + " failed: " + ex.Message); }
        }

        private static Assembly Resolve(object sender, ResolveEventArgs args)
        {
            try
            {
                string simple = new AssemblyName(args.Name).Name;
                if (simple == "Microsoft.Web.WebView2.Core")
                {
                    string path = Path.Combine(AppPaths.RuntimeDir, simple + ".dll");
                    if (File.Exists(path)) return Assembly.LoadFrom(path);
                }
            }
            catch { }
            return null;
        }
    }

    internal static class BridgeManager
    {
        public const string StatusUrl = "http://localhost:8080/api/status";
        public static volatile string LastError = "";
        private static readonly object _lock = new object();
        private static readonly object _logLock = new object();
        private static Process _proc;
        private static bool _owned;

        public static bool IsUp()
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(StatusUrl);
                req.Method = "GET";
                req.Timeout = 900;
                req.ReadWriteTimeout = 900;
                req.Proxy = null;
                req.KeepAlive = false;
                req.AllowAutoRedirect = false;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    return (int)resp.StatusCode == 200;
                }
            }
            catch { return false; }
        }

        public static bool EnsureBridge()
        {
            lock (_lock)
            {
                if (IsUp()) { LastError = ""; return true; }
                bool needSpawn = true;
                try { if (_proc != null && !_proc.HasExited) needSpawn = false; }
                catch { }
                if (needSpawn)
                {
                    string err;
                    if (!Spawn(out err)) { LastError = err; return false; }
                }
                Stopwatch sw = Stopwatch.StartNew();
                while (sw.ElapsedMilliseconds < 25000)
                {
                    if (IsUp()) { LastError = ""; return true; }
                    Thread.Sleep(300);
                }
                LastError = "تعذّر تشغيل خادم الجسر خلال المهلة المحددة — تتم إعادة المحاولة تلقائياً…";
                return false;
            }
        }

        private static bool Spawn(out string err)
        {
            err = "";
            try
            {
                string root = AppPaths.ProjectRoot;
                string bridgeDir = Path.Combine(root, "tools", "bridge");
                string server = Path.Combine(bridgeDir, "server.js");
                if (!File.Exists(server))
                {
                    err = "ملفات الجسر غير موجودة بجانب التطبيق.";
                    AppPaths.Log("bridge missing: " + server);
                    return false;
                }
                string node = FindNode();
                if (node == null)
                {
                    err = "Node.js غير مثبت على الجهاز — ثبّته من nodejs.org ثم أعد تشغيل الطابعة.";
                    AppPaths.Log("node not found");
                    return false;
                }
                ProcessStartInfo psi = new ProcessStartInfo(node, "server.js");
                psi.WorkingDirectory = bridgeDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.RedirectStandardInput = false;
                try { File.WriteAllText(AppPaths.BridgeLog, "", Encoding.UTF8); } catch { }
                Process p = new Process();
                p.StartInfo = psi;
                p.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) AppendBridgeLog(e.Data); };
                p.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) AppendBridgeLog(e.Data); };
                p.EnableRaisingEvents = true;
                p.Exited += delegate(object s, EventArgs e) { AppPaths.Log("bridge process exited (owned=" + _owned + ")"); };
                if (!p.Start()) { err = "تعذّر بدء تشغيل خادم الجسر."; return false; }
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();
                _proc = p;
                _owned = true;
                AppPaths.Log("bridge spawned pid=" + p.Id + " node=" + node + " root=" + root);
                return true;
            }
            catch (Exception ex)
            {
                err = "تعذّر تشغيل خادم الجسر: " + ex.Message;
                AppPaths.Log("Spawn bridge failed: " + ex);
                return false;
            }
        }

        private static void AppendBridgeLog(string line)
        {
            try
            {
                lock (_logLock)
                {
                    File.AppendAllText(AppPaths.BridgeLog, line + "\r\n", Encoding.UTF8);
                }
            }
            catch { }
        }

        private static string FindNode()
        {
            string env = Environment.GetEnvironmentVariable("NODE_EXE");
            if (!string.IsNullOrEmpty(env) && File.Exists(env)) return env;
            string path = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] dirs = path.Split(';');
            foreach (string raw in dirs)
            {
                try
                {
                    string d = raw.Trim().Trim('"');
                    if (d.Length == 0) continue;
                    string c = Path.Combine(d, "node.exe");
                    if (File.Exists(c)) return c;
                }
                catch { }
            }
            string[] fixedPaths = new string[]
            {
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "nodejs", "node.exe")
            };
            foreach (string c in fixedPaths) { if (File.Exists(c)) return c; }
            return null;
        }

        public static void ShutdownOwned()
        {
            lock (_lock)
            {
                try
                {
                    if (!_owned || _proc == null) return;
                    bool alive = false;
                    try { alive = !_proc.HasExited; } catch { }
                    if (alive)
                    {
                        _proc.Kill();
                        AppPaths.Log("bridge (owned) stopped on exit");
                    }
                    _owned = false;
                }
                catch (Exception ex) { AppPaths.Log("ShutdownOwned: " + ex.Message); }
            }
        }
    }

    internal static class SingleInstance
    {
        private static Mutex _mutex;

        public static bool Acquire()
        {
            bool created;
            _mutex = new Mutex(true, "Local\\IslamArena_PrinterApp2_v1", out created);
            if (!created)
            {
                try { _mutex.Dispose(); } catch { }
                _mutex = null;
            }
            return created;
        }

        public static void ActivateExisting()
        {
            try
            {
                Process me = Process.GetCurrentProcess();
                Process[] list = Process.GetProcessesByName(me.ProcessName);
                foreach (Process p in list)
                {
                    if (p.Id == me.Id) continue;
                    try
                    {
                        p.Refresh();
                        IntPtr h = p.MainWindowHandle;
                        if (h != IntPtr.Zero)
                        {
                            Native.ShowWindowAsync(h, 9);
                            Native.SetForegroundWindow(h);
                            break;
                        }
                    }
                    catch { }
                }
            }
            catch { }
        }
    }

    internal sealed class PrinterForm : Form
    {
        private static readonly string PrinterUrl = "http://localhost:8080/countries?app=1" + (Environment.CommandLine.IndexOf("--preview", StringComparison.OrdinalIgnoreCase) >= 0 ? "&preview=1" : "") + (Environment.CommandLine.IndexOf("--clean", StringComparison.OrdinalIgnoreCase) >= 0 ? "&clean=1" : ""); /* --clean: بث نظيف بلا أدوات ظاهرة (التحكم من صفحة الويب) */
        private const string PanelUrl = "http://localhost:8080/panel";
        private const string BrowserArgs = "--autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion --force-color-profile=srgb";
        private const int HOTKEY_ID = 0xB001;
        private const int WM_HOTKEY = 0x0312;
        private const int WM_NCLBUTTONDOWN = 0x00A1;
        private const int HTCAPTION = 0x0002;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOZORDER = 0x0004;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_FRAMECHANGED = 0x0020;
        private const uint MOD_ALT = 0x0001;
        private const uint MOD_CONTROL = 0x0002;

        private readonly bool startCapture;
        private readonly bool selftest;
        private readonly string selftestOut;

        private Panel host;
        private Panel titleBar;
        private Bitmap titleIconBmp;
        private Label btnMin;
        private Label btnClose;
        private CoreWebView2Environment env;
        private CoreWebView2Controller controller;
        private CoreWebView2 core;
        private NotifyIcon tray;
        private ContextMenuStrip trayMenu;
        private ToolStripMenuItem miCapture;
        private ToolStripMenuItem miShow;
        private Icon appIcon;
        private WinTimer timer;
        private WinTimer balloonTimer;

        private bool webReady;
        private bool pageLoaded;
        private bool navigating;
        private bool waitingPrinterNav;
        private bool captureMode;
        private bool bridgeTaskRunning;
        private bool healthCheckRunning;
        private bool appClosing;
        private bool firstLoaded;
        private bool selfTestRunning;
        private bool selfTestDone;
        private WinTimer selfTestWatchdog;
        private bool hotkeyRegistered;
        private int bridgeFailStreak;
        private DateTime lastNavAttempt = DateTime.MinValue;
        private DateTime lastEnsureAttempt = DateTime.MinValue;
        private DateTime lastHealthCheck = DateTime.MinValue;

        public PrinterForm(bool startCapture, bool selftest, string selftestOut)
        {
            this.startCapture = startCapture;
            this.selftest = selftest;
            this.selftestOut = selftestOut;

            Text = "طابعة خاصة — Islam Arena";
            AutoScaleMode = AutoScaleMode.None;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            BackColor = Color.FromArgb(4, 10, 9);
            KeyPreview = true;
            DoubleBuffered = true;
            ShowInTaskbar = true;
            // Required so Windows/WinForms allow the 1080x1920 capture window
            // to be taller than the physical monitor (MaxWindowTrackSize otherwise clamps to ~1102px).
            MaximumSize = new Size(1080, 1920);

            try
            {
                using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("IslamCountries.Resources.app.ico"))
                {
                    if (s != null) appIcon = new Icon(s);
                }
                if (appIcon != null) Icon = appIcon;
            }
            catch { }

            host = new Panel();
            host.Dock = DockStyle.Fill;
            host.BackColor = Color.FromArgb(4, 10, 9);
            host.TabStop = false;
            host.Resize += delegate { SyncControllerBounds(); };

            SetupTitleBar();

            Controls.Add(host);
            Controls.Add(titleBar);

            Move += delegate { NotifyParentWindowMoved(); };
            Resize += delegate { NotifyParentWindowMoved(); };
            VisibleChanged += delegate { UpdateTrayState(); };
            Resize += delegate { UpdateTrayState(); };

            if (!selftest) SetupTray();

            timer = new WinTimer();
            timer.Interval = 1600;
            timer.Tick += OnTimerTick;
        }

        /* =========================================================
           Title bar (preview mode only)
           ========================================================= */
        private void SetupTitleBar()
        {
            titleBar = new Panel();
            titleBar.Height = 38;
            titleBar.Dock = DockStyle.Top;
            titleBar.BackColor = Color.FromArgb(10, 28, 24);
            titleBar.Font = new Font("Segoe UI", 11f, FontStyle.Bold);
            titleBar.MouseDown += BeginFormDrag;
            titleBar.Paint += OnTitleBarPaint;
            try
            {
                using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("IslamCountries.Resources.app128.png"))
                {
                    if (s != null)
                    {
                        using (Image img = Image.FromStream(s))
                        {
                            Bitmap b = new Bitmap(22, 22, System.Drawing.Imaging.PixelFormat.Format32bppArgb);
                            using (Graphics gg = Graphics.FromImage(b))
                            using (System.Drawing.Imaging.ImageAttributes ia = new System.Drawing.Imaging.ImageAttributes())
                            {
                                gg.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                                gg.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                                gg.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                                gg.Clear(Color.Transparent);
                                ia.SetWrapMode(System.Drawing.Drawing2D.WrapMode.TileFlipXY);
                                gg.DrawImage(img, new Rectangle(0, 0, 22, 22), 0, 0, img.Width, img.Height, GraphicsUnit.Pixel, ia);
                            }
                            titleIconBmp = b;
                        }
                    }
                }
            }
            catch { }

            btnMin = MakeTitleButton("—", new Point(4, 2));
            btnClose = MakeTitleButton("✕", new Point(42, 2));
            btnMin.MouseEnter += delegate { btnMin.BackColor = Color.FromArgb(27, 64, 55); };
            btnMin.MouseLeave += delegate { btnMin.BackColor = Color.FromArgb(10, 28, 24); };
            btnClose.MouseEnter += delegate { btnClose.BackColor = Color.FromArgb(125, 43, 43); btnClose.ForeColor = Color.White; };
            btnClose.MouseLeave += delegate { btnClose.BackColor = Color.FromArgb(10, 28, 24); btnClose.ForeColor = Color.FromArgb(231, 192, 122); };
            btnMin.Click += delegate { WindowState = FormWindowState.Minimized; };
            btnClose.Click += delegate { Close(); };

            titleBar.Controls.Add(btnMin);
            titleBar.Controls.Add(btnClose);
            btnMin.BringToFront();
            btnClose.BringToFront();
        }

        private void OnTitleBarPaint(object sender, PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            int w = titleBar.Width, h = titleBar.Height;
            using (Pen p = new Pen(Color.FromArgb(70, 231, 192, 122), 1f))
            {
                g.DrawLine(p, 0, h - 1, w, h - 1);
            }
            int iconSize = 22;
            int iconX = w - 12 - iconSize;
            int iconY = (h - iconSize) / 2;
            if (titleIconBmp != null && iconX > 90)
            {
                g.DrawImage(titleIconBmp, iconX, iconY, iconSize, iconSize);
            }
            int textLeft = 82;
            int textRight = Math.Max(textLeft + 10, iconX - 8);
            Rectangle tr = new Rectangle(textLeft, 0, textRight - textLeft, h);
            TextRenderer.DrawText(g, "طابعة خاصة", titleBar.Font, tr, Color.FromArgb(231, 192, 122),
                TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft | TextFormatFlags.NoPadding | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
        }

        private Label MakeTitleButton(string glyph, Point loc)
        {
            Label b = new Label();
            b.Text = glyph;
            b.AutoSize = false;
            b.Size = new Size(34, 34);
            b.Location = loc;
            b.TextAlign = ContentAlignment.MiddleCenter;
            b.ForeColor = Color.FromArgb(231, 192, 122);
            b.BackColor = Color.FromArgb(10, 28, 24);
            b.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
            b.Cursor = Cursors.Hand;
            b.UseMnemonic = false;
            return b;
        }

        private void BeginFormDrag(object sender, MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left || captureMode) return;
            Native.ReleaseCapture();
            Native.SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)HTCAPTION, IntPtr.Zero);
        }

        /* =========================================================
           Window modes
           ========================================================= */
        private void ApplyPreviewMode()
        {
            titleBar.Visible = true;
            int barH = titleBar.Height;
            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            int availH = wa.Height - 84;
            int h = Math.Min(availH, (int)Math.Round(wa.Height * 0.88)) - barH;
            if (h < 300) h = 300;
            int w = (int)Math.Round(h * 9.0 / 16.0);
            int availW = wa.Width - 80;
            if (w > availW)
            {
                w = Math.Max(240, availW);
                h = (int)Math.Round(w * 16.0 / 9.0);
            }
            int totalH = h + barH;
            ClientSize = new Size(w, totalH);
            Location = new Point(wa.Left + (wa.Width - w) / 2, wa.Top + (wa.Height - totalH) / 2);
            SyncControllerBounds();
        }

        private void EnterCaptureMode()
        {
            if (captureMode) return;
            captureMode = true;
            titleBar.Visible = false;
            WindowState = FormWindowState.Normal;
            ClientSize = new Size(1080, 1920);
            if (IsHandleCreated)
            {
                Native.SetWindowPos(Handle, IntPtr.Zero, 0, 0, 1080, 1920, SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            SyncControllerBounds();
            UpdateTrayState();
            AppPaths.Log("capture mode ON client=" + ClientSize.Width + "x" + ClientSize.Height + " host=" + host.ClientSize.Width + "x" + host.ClientSize.Height);
        }

        private void ExitCaptureMode()
        {
            if (!captureMode) return;
            captureMode = false;
            ApplyPreviewMode();
            UpdateTrayState();
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            try { Native.SetForegroundWindow(Handle); } catch { }
            AppPaths.Log("capture mode OFF client=" + ClientSize.Width + "x" + ClientSize.Height + " host=" + host.ClientSize.Width + "x" + host.ClientSize.Height);
        }

        private void ToggleCaptureMode()
        {
            if (selftest) return;
            if (captureMode) ExitCaptureMode(); else EnterCaptureMode();
        }

        /* =========================================================
           Tray
           ========================================================= */
        private void SetupTray()
        {
            trayMenu = new ContextMenuStrip();
            trayMenu.RightToLeft = RightToLeft.Yes;
            trayMenu.ShowImageMargin = false;

            ToolStripMenuItem miTitle = new ToolStripMenuItem("طابعة خاصة — Islam Arena");
            miTitle.Enabled = false;

            miCapture = new ToolStripMenuItem("وضع الالتقاط 1080×1920  (F11)");
            miCapture.Click += delegate { ToggleCaptureMode(); };

            miShow = new ToolStripMenuItem("إخفاء النافذة");
            miShow.Click += delegate
            {
                if (Visible && WindowState != FormWindowState.Minimized) Hide();
                else ShowFromTray();
            };

            ToolStripMenuItem miReload = new ToolStripMenuItem("إعادة تحميل الطابعة");
            miReload.Click += delegate { ReloadPrinter(); };

            ToolStripMenuItem miPanel = new ToolStripMenuItem("فتح لوحة التحكم");
            miPanel.Click += delegate
            {
                try { Process.Start(new ProcessStartInfo(PanelUrl) { UseShellExecute = true }); }
                catch { }
            };

            ToolStripMenuItem miExit = new ToolStripMenuItem("خروج");
            miExit.Click += delegate { Close(); };

            trayMenu.Items.Add(miTitle);
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add(miCapture);
            trayMenu.Items.Add(miShow);
            trayMenu.Items.Add(miReload);
            trayMenu.Items.Add(miPanel);
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add(miExit);

            tray = new NotifyIcon();
            tray.Icon = appIcon != null ? appIcon : SystemIcons.Application;
            tray.Text = "طابعة خاصة — Islam Arena";
            tray.ContextMenuStrip = trayMenu;
            tray.Visible = true;
            tray.DoubleClick += delegate { ShowFromTray(); };
            UpdateTrayState();
        }

        private void UpdateTrayState()
        {
            if (miCapture != null) miCapture.Checked = captureMode;
            if (miShow != null)
            {
                bool shown = Visible && WindowState != FormWindowState.Minimized;
                miShow.Text = shown ? "إخفاء النافذة" : "إظهار النافذة";
            }
        }

        private void ShowFromTray()
        {
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            try { Native.SetForegroundWindow(Handle); } catch { }
        }

        /* =========================================================
           WebView2
           ========================================================= */
        private void StartWebViewInit()
        {
            InitWebViewAsync();
        }

        private async void InitWebViewAsync()
        {
            try
            {
                string userData = Path.Combine(AppPaths.DataDir, "WebView2");
                Directory.CreateDirectory(userData);
                CoreWebView2EnvironmentOptions opts = new CoreWebView2EnvironmentOptions(BrowserArgs);
                env = await CoreWebView2Environment.CreateAsync(null, userData, opts);
                if (IsDisposed || appClosing) return;
                controller = await env.CreateCoreWebView2ControllerAsync(host.Handle);
                if (IsDisposed || appClosing)
                {
                    try { controller.Close(); } catch { }
                    return;
                }

                controller.DefaultBackgroundColor = Color.FromArgb(255, 4, 10, 9);
                controller.RasterizationScale = 1.0;
                controller.ShouldDetectMonitorScaleChanges = false;
                controller.AllowExternalDrop = false;
                controller.ZoomFactor = 1.0;
                controller.IsVisible = true;
                controller.AcceleratorKeyPressed += OnAcceleratorKeyPressed;

                core = controller.CoreWebView2;
                CoreWebView2Settings st = core.Settings;
                st.AreDefaultContextMenusEnabled = false;
                st.AreDevToolsEnabled = false;
                st.IsStatusBarEnabled = false;
                st.IsZoomControlEnabled = false;
                st.AreBrowserAcceleratorKeysEnabled = true;
                st.IsBuiltInErrorPageEnabled = true;
                st.IsSwipeNavigationEnabled = false;
                st.IsPinchZoomEnabled = false;
                st.IsGeneralAutofillEnabled = false;
                st.IsPasswordAutosaveEnabled = false;
                st.IsWebMessageEnabled = false;

                core.NavigationCompleted += OnNavigationCompleted;
                core.ProcessFailed += OnProcessFailed;
                core.NewWindowRequested += OnNewWindowRequested;

                webReady = true;
                SyncControllerBounds();
                core.NavigateToString(LoadingHtml("جارٍ تجهيز الطابعة…", false));
                AppPaths.Log("webview ready; runtime=" + CoreWebView2Environment.GetAvailableBrowserVersionString() + " host=" + host.ClientSize.Width + "x" + host.ClientSize.Height);
                StartEnsureBridgeAsync();
            }
            catch (Exception ex)
            {
                AppPaths.Log("WebView init failed: " + ex);
                ShowFatal("تعذّر تشغيل محرك العرض (WebView2).\nتأكد من تثبيت Microsoft Edge WebView2 Runtime ثم أعد تشغيل التطبيق.\n\n" + ex.Message);
            }
        }

        private void SyncControllerBounds()
        {
            if (controller == null) return;
            try
            {
                int w = host.ClientSize.Width;
                int h = host.ClientSize.Height;
                if (w <= 0 || h <= 0) return;
                controller.Bounds = new Rectangle(0, 0, w, h);
            }
            catch (Exception ex) { AppPaths.Log("SyncControllerBounds: " + ex.Message); }
        }

        private void NotifyParentWindowMoved()
        {
            if (controller == null) return;
            try { controller.NotifyParentWindowPositionChanged(); } catch { }
        }

        private void OnAcceleratorKeyPressed(object sender, CoreWebView2AcceleratorKeyPressedEventArgs e)
        {
            bool down = e.KeyEventKind == CoreWebView2KeyEventKind.KeyDown || e.KeyEventKind == CoreWebView2KeyEventKind.SystemKeyDown;
            if (!down) return;
            uint vk = e.VirtualKey;
            if (vk == 0x7A) // F11 — toggle 1080x1920 capture mode
            {
                e.Handled = true;
                PostUi(delegate { ToggleCaptureMode(); });
            }
            else if (vk == 0x1B) // Esc — leave capture mode
            {
                if (captureMode)
                {
                    e.Handled = true;
                    PostUi(delegate { ExitCaptureMode(); });
                }
            }
            else if (vk == 0x74) // F5 — reload printer
            {
                e.Handled = true;
                PostUi(delegate { ReloadPrinter(); });
            }
            else if (vk == 0x7B || e.IsBrowserAcceleratorKeyEnabled)
            {
                // Block other browser accelerators (print, find, save, view-source, zoom, ...)
                e.Handled = true;
            }
        }

        private void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            try
            {
                if (!string.IsNullOrEmpty(e.Uri) && e.Uri.IndexOf("/panel", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    Process.Start(new ProcessStartInfo(PanelUrl) { UseShellExecute = true });
                }
            }
            catch { }
        }

        private void OnProcessFailed(object sender, CoreWebView2ProcessFailedEventArgs e)
        {
            AppPaths.Log("webview process failed: " + e.ProcessFailedKind);
            PostUi(delegate
            {
                if (appClosing || IsDisposed) return;
                pageLoaded = false;
                waitingPrinterNav = false;
                navigating = false;
                try { if (core != null) core.NavigateToString(LoadingHtml("جارٍ إعادة تشغيل الطابعة…", false)); }
                catch { }
                StartEnsureBridgeAsync();
            });
        }

        /* =========================================================
           Bridge + navigation
           ========================================================= */
        private async void StartEnsureBridgeAsync()
        {
            if (bridgeTaskRunning || appClosing || !webReady) return;
            bridgeTaskRunning = true;
            lastEnsureAttempt = DateTime.UtcNow;
            bool ok = false;
            try { ok = await Task.Run((Func<bool>)BridgeManager.EnsureBridge); }
            catch (Exception ex) { AppPaths.Log("EnsureBridge exception: " + ex.Message); }
            bridgeTaskRunning = false;
            if (IsDisposed || appClosing) return;
            if (ok)
            {
                bridgeFailStreak = 0;
                if (!pageLoaded && !navigating) NavigateToPrinter();
            }
            else
            {
                pageLoaded = false;
                try { if (core != null) core.NavigateToString(LoadingHtml(BridgeManager.LastError, true)); }
                catch { }
            }
        }

        private void NavigateToPrinter()
        {
            if (core == null || appClosing) return;
            waitingPrinterNav = true;
            navigating = true;
            lastNavAttempt = DateTime.UtcNow;
            try
            {
                core.Navigate(PrinterUrl);
                AppPaths.Log("navigate " + PrinterUrl);
            }
            catch (Exception ex)
            {
                waitingPrinterNav = false;
                navigating = false;
                AppPaths.Log("navigate failed: " + ex.Message);
            }
        }

        private void ReloadPrinter()
        {
            if (selftest || appClosing || !webReady) return;
            pageLoaded = false;
            navigating = false;
            waitingPrinterNav = false;
            try { if (core != null) core.NavigateToString(LoadingHtml("جارٍ إعادة تحميل الطابعة…", false)); }
            catch { }
            StartEnsureBridgeAsync();
        }

        private void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            string src = "";
            try { if (core != null) src = core.Source ?? ""; } catch { }
            bool isPrinter = src.IndexOf("localhost:8080/countries", StringComparison.OrdinalIgnoreCase) >= 0;
            if (!isPrinter) return;
            waitingPrinterNav = false;
            navigating = false;
            if (e.IsSuccess)
            {
                pageLoaded = true;
                bridgeFailStreak = 0;
                AppPaths.Log("printer loaded src=" + src);
                OnPrinterLoaded();
            }
            else
            {
                pageLoaded = false;
                AppPaths.Log("printer nav failed: " + e.WebErrorStatus + " src=" + src);
                try { if (core != null) core.NavigateToString(LoadingHtml("جارٍ الاتصال بالجسر…", false)); }
                catch { }
            }
        }

        private void OnPrinterLoaded()
        {
            if (selftest)
            {
                if (!selfTestRunning) { selfTestRunning = true; RunSelfTestAsync(); }
                return;
            }
            if (!firstLoaded)
            {
                firstLoaded = true;
                if (balloonTimer != null) { try { balloonTimer.Stop(); balloonTimer.Dispose(); } catch { } }
                balloonTimer = new WinTimer();
                balloonTimer.Interval = 2600;
                balloonTimer.Tick += delegate
                {
                    balloonTimer.Stop();
                    if (appClosing || tray == null) return;
                    try
                    {
                        string tip = captureMode
                            ? "الطابعة تعمل بوضع الالتقاط 1080×1920 — اضغط F11 أو Ctrl+Alt+P للعودة للمعاينة."
                            : "الطابعة جاهزة — اضغط F11 لدخول وضع الالتقاط 1080×1920، و Ctrl+Alt+P للتبديل من أي مكان.";
                        tray.ShowBalloonTip(3500, "طابعة خاصة", tip, ToolTipIcon.None);
                    }
                    catch { }
                };
                balloonTimer.Start();
            }
        }

        private void OnTimerTick(object sender, EventArgs e)
        {
            if (selftest || appClosing || !webReady) return;
            DateTime now = DateTime.UtcNow;
            if (waitingPrinterNav && (now - lastNavAttempt).TotalSeconds > 8)
            {
                AppPaths.Log("navigation timeout — retry");
                waitingPrinterNav = false;
                navigating = false;
            }
            if (pageLoaded)
            {
                if (!healthCheckRunning && (now - lastHealthCheck).TotalSeconds > 2.4)
                {
                    lastHealthCheck = now;
                    healthCheckRunning = true;
                    Task.Run((Func<bool>)BridgeManager.IsUp).ContinueWith(delegate(Task<bool> t)
                    {
                        bool ok = t.Status == TaskStatus.RanToCompletion && t.Result;
                        PostUi(delegate
                        {
                            healthCheckRunning = false;
                            if (appClosing || IsDisposed) return;
                            if (ok) { bridgeFailStreak = 0; return; }
                            bridgeFailStreak++;
                            if (bridgeFailStreak >= 2 && pageLoaded)
                            {
                                pageLoaded = false;
                                try { if (core != null) core.NavigateToString(LoadingHtml("انقطع الاتصال بالجسر — جارٍ إعادة التشغيل…", false)); }
                                catch { }
                                StartEnsureBridgeAsync();
                            }
                        });
                    });
                }
            }
            if (!pageLoaded && !navigating && !bridgeTaskRunning && (now - lastEnsureAttempt).TotalSeconds > 2.5)
            {
                StartEnsureBridgeAsync();
            }
        }

        private void PostUi(Action action)
        {
            try
            {
                if (!IsDisposed && IsHandleCreated) BeginInvoke((MethodInvoker)delegate { action(); });
            }
            catch { }
        }

        private void ShowFatal(string msg)
        {
            AppPaths.Log("FATAL: " + msg.Replace("\r\n", " | "));
            if (selftest)
            {
                selfTestDone = true;
                Program.ExitCode = 3;
                try { Close(); } catch { }
                return;
            }
            MessageBox.Show(this, msg, "طابعة خاصة", MessageBoxButtons.OK, MessageBoxIcon.Error, MessageBoxDefaultButton.Button1, MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign);
        }

        /* =========================================================
           Loading screen
           ========================================================= */
        private static string LoadingHtml(string message, bool isError)
        {
            string msg = WebUtility.HtmlEncode(message ?? "");
            StringBuilder sb = new StringBuilder();
            sb.Append("<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><title>طابعة خاصة</title><style>");
            sb.Append("html,body{height:100%;margin:0;overflow:hidden;background:radial-gradient(900px 700px at 50% 34%,#143b31 0%,#0a211c 48%,#040d0b 100%);font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#e7c07a}");
            sb.Append(".wrap{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center;padding:40px}");
            sb.Append(".frame{position:absolute;inset:28px;border:1px solid rgba(231,192,122,.35);border-radius:26px;pointer-events:none}");
            sb.Append(".t{font-size:56px;font-weight:700}");
            sb.Append(".m{font-size:30px;color:#f3dfb6;opacity:.92;line-height:1.7;max-width:820px}");
            sb.Append(".ring{width:92px;height:92px;border-radius:50%;border:6px solid rgba(231,192,122,.18);border-top-color:#e7c07a;animation:sp 1s linear infinite}");
            if (isError) sb.Append(".ring{animation:none;border-color:rgba(196,106,85,.35);border-top-color:#c46a55}");
            sb.Append("@keyframes sp{to{transform:rotate(360deg)}}");
            sb.Append("</style></head><body><div class=\"frame\"></div><div class=\"wrap\">");
            sb.Append("<div class=\"ring\"></div><div class=\"t\">طابعة خاصة</div><div class=\"m\">").Append(msg).Append("</div></div></body></html>");
            return sb.ToString();
        }

        /* =========================================================
           Self-test (headless verification, writes PNG + report)
           ========================================================= */
        private async void RunSelfTestAsync()
        {
            StringBuilder rep = new StringBuilder();
            bool pass = false;
            try
            {
                await Task.Delay(3000);
                string js1 = "(function(){var v=document.getElementById('deskVideo');var sc=document.getElementById('scene');return {iw:window.innerWidth,ih:window.innerHeight,dpr:window.devicePixelRatio,fit:sc?sc.style.getPropertyValue('--fit'):'',ox:sc?sc.style.getPropertyValue('--ox'):'',oy:sc?sc.style.getPropertyValue('--oy'):'',title:document.title,url:location.href,videoReady:v?v.readyState:-1,videoPaused:v?v.paused:null,videoTime:v?v.currentTime:-1,videoW:v?v.videoWidth:0,videoH:v?v.videoHeight:0,videoSrc:v?v.currentSrc:'',canvasW:(document.getElementById('p2bg')?document.getElementById('p2bg').width:0),canvasH:(document.getElementById('p2bg')?document.getElementById('p2bg').height:0),cards:document.querySelectorAll('.card').length,fonts:(document.fonts?document.fonts.status:'n/a')};})()";
                string m1 = await core.ExecuteScriptAsync(js1);
                await Task.Delay(1400);
                string js2 = "(function(){var v=document.getElementById('deskVideo');return {videoTime:v?v.currentTime:-1,videoPaused:v?v.paused:null,iw:window.innerWidth,ih:window.innerHeight};})()";
                string m2 = await core.ExecuteScriptAsync(js2);

                string png = selftestOut;
                if (string.IsNullOrEmpty(png)) png = Path.Combine(Path.GetTempPath(), "islamcountries_selftest.png");
                string dir = Path.GetDirectoryName(png);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                using (FileStream fs = new FileStream(png, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, fs);
                }
                int pw = 0, ph = 0;
                long pngLen = 0;
                try
                {
                    byte[] bb = File.ReadAllBytes(png);
                    pngLen = bb.Length;
                    if (bb.Length > 24)
                    {
                        pw = (bb[16] << 24) | (bb[17] << 16) | (bb[18] << 8) | bb[19];
                        ph = (bb[20] << 24) | (bb[21] << 16) | (bb[22] << 8) | bb[23];
                    }
                }
                catch { }

                int iw = JsonInt(m1, "iw"), ih = JsonInt(m1, "ih"), vw = JsonInt(m1, "videoW"), vh = JsonInt(m1, "videoH");
                double dpr = JsonNum(m1, "dpr");
                double t1 = JsonNum(m1, "videoTime"), t2 = JsonNum(m2, "videoTime");
                bool paused1 = JsonBool(m1, "videoPaused"), paused2 = JsonBool(m2, "videoPaused");
                bool bridge = BridgeManager.IsUp();
                int hostW = host.ClientSize.Width, hostH = host.ClientSize.Height;
                int ctrlW = 0, ctrlH = 0;
                double rscale = 0;
                try { ctrlW = controller.Bounds.Width; ctrlH = controller.Bounds.Height; rscale = controller.RasterizationScale; }
                catch { }

                rep.AppendLine("selftest " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
                rep.AppendLine("window client=" + ClientSize.Width + "x" + ClientSize.Height + " form=" + Width + "x" + Height + " host=" + hostW + "x" + hostH + " controller=" + ctrlW + "x" + ctrlH + " rasterScale=" + rscale.ToString("0.###", CultureInfo.InvariantCulture));
                rep.AppendLine("metrics1=" + m1);
                rep.AppendLine("metrics2=" + m2);
                rep.AppendLine("bridge=" + bridge + " png=" + png + " pngBytes=" + pngLen + " pngSize=" + pw + "x" + ph + " videoDelta=" + (t2 - t1).ToString("0.###", CultureInfo.InvariantCulture) + "s canvas=" + JsonInt(m1, "canvasW") + "x" + JsonInt(m1, "canvasH"));
                pass = (iw == 1080 && ih == 1920 && Math.Abs(dpr - 1.0) < 0.01
                    && JsonInt(m1, "canvasW") == 1080 && JsonInt(m1, "canvasH") == 1920
                    && pw == 1080 && ph == 1920 && pngLen > 50000);
                rep.AppendLine("PASS=" + pass);
            }
            catch (Exception ex)
            {
                rep.AppendLine("SELFTEST ERROR: " + ex);
                pass = false;
            }
            try
            {
                string basePng = string.IsNullOrEmpty(selftestOut) ? Path.Combine(Path.GetTempPath(), "islamcountries_selftest.png") : selftestOut;
                File.WriteAllText(basePng + ".txt", rep.ToString(), new UTF8Encoding(false));
            }
            catch { }
            AppPaths.Log(rep.ToString().Replace("\r\n", " | "));
            Program.ExitCode = pass ? 0 : 2;
            selfTestDone = true;
            try { Close(); }
            catch { Environment.Exit(Program.ExitCode); }
        }

        private static int JsonInt(string json, string key)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(key) + "\":(-?[0-9]+)");
            int v;
            return m.Success && int.TryParse(m.Groups[1].Value, NumberStyles.Integer, CultureInfo.InvariantCulture, out v) ? v : 0;
        }

        private static double JsonNum(string json, string key)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(key) + "\":(-?[0-9]+(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)");
            double v;
            return m.Success && double.TryParse(m.Groups[1].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : 0;
        }

        private static bool JsonBool(string json, string key)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(key) + "\":(true|false|null)");
            return m.Success && m.Groups[1].Value == "true";
        }

        /* =========================================================
           Lifecycle
           ========================================================= */
        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            if (captureMode) return;
            if (startCapture || selftest) EnterCaptureMode();
            else ApplyPreviewMode();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            AppPaths.Log("shown capture=" + captureMode + " client=" + ClientSize.Width + "x" + ClientSize.Height + " selftest=" + selftest);
            StartWebViewInit();
            /* فتح صفحة التحكم الويب تلقائيًا في المتصفح عند تشغيل التطبيق (وضع المعاينة فقط) */
            if (!selftest)
            {
                Task.Delay(3500).ContinueWith((t) =>
                {
                    try { Process.Start("http://localhost:8080/control"); } catch (Exception ex) { AppPaths.Log("control open failed: " + ex.Message); }
                });
            }
            timer.Start();
            if (selftest)
            {
                selfTestWatchdog = new WinTimer();
                selfTestWatchdog.Interval = 45000;
                selfTestWatchdog.Tick += delegate
                {
                    selfTestWatchdog.Stop();
                    if (selfTestDone) return;
                    selfTestDone = true;
                    try
                    {
                        string basePng = string.IsNullOrEmpty(selftestOut) ? Path.Combine(Path.GetTempPath(), "islamcountries_selftest.png") : selftestOut;
                        File.WriteAllText(basePng + ".txt", "SELFTEST TIMEOUT after 45s\r\n" + (repLog() ?? ""), new UTF8Encoding(false));
                    }
                    catch { }
                    Program.ExitCode = 4;
                    Close();
                };
                selfTestWatchdog.Start();
            }
        }

        private static string repLog()
        {
            try { return File.ReadAllText(AppPaths.AppLog, Encoding.UTF8); } catch { return ""; }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (!selftest && !hotkeyRegistered)
            {
                try
                {
                    hotkeyRegistered = Native.RegisterHotKey(Handle, HOTKEY_ID, MOD_CONTROL | MOD_ALT, 0x50); // Ctrl+Alt+P
                    if (!hotkeyRegistered) AppPaths.Log("RegisterHotKey Ctrl+Alt+P failed");
                }
                catch { }
            }
        }

        protected override void OnHandleDestroyed(EventArgs e)
        {
            if (hotkeyRegistered)
            {
                try { Native.UnregisterHotKey(Handle, HOTKEY_ID); } catch { }
                hotkeyRegistered = false;
            }
            base.OnHandleDestroyed(e);
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_HOTKEY && m.WParam.ToInt32() == HOTKEY_ID)
            {
                ToggleCaptureMode();
                return;
            }
            base.WndProc(ref m);
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            appClosing = true;
            try { timer.Stop(); } catch { }
            if (selfTestWatchdog != null) { try { selfTestWatchdog.Stop(); selfTestWatchdog.Dispose(); } catch { } selfTestWatchdog = null; }
            if (balloonTimer != null) { try { balloonTimer.Stop(); balloonTimer.Dispose(); } catch { } balloonTimer = null; }
            base.OnFormClosing(e);
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            if (tray != null)
            {
                try { tray.Visible = false; tray.Dispose(); } catch { }
                tray = null;
            }
            if (trayMenu != null) { try { trayMenu.Dispose(); } catch { } trayMenu = null; }
            if (titleIconBmp != null) { try { titleIconBmp.Dispose(); } catch { } titleIconBmp = null; }
            if (controller != null)
            {
                try
                {
                    try { controller.AcceleratorKeyPressed -= OnAcceleratorKeyPressed; } catch { }
                    controller.Close();
                }
                catch { }
                controller = null;
            }
            BridgeManager.ShutdownOwned();
            base.OnFormClosed(e);
        }
    }

    internal static class Program
    {
        public static int ExitCode = 0;

        [STAThread]
        private static int Main(string[] args)
        {
            bool capture = true; /* الافتراضي: وضع الالتقاط 1080x1920 للبث عالي الجودة (--preview للمعاينة المصغرة) */
            bool selftest = false;
            string selftestOut = null;
            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i];
                if (a.Equals("--capture", StringComparison.OrdinalIgnoreCase)) capture = true;
                else if (a.Equals("--preview", StringComparison.OrdinalIgnoreCase)) capture = false;
                else if (a.Equals("--selftest", StringComparison.OrdinalIgnoreCase))
                {
                    selftest = true;
                    if (i + 1 < args.Length && !args[i + 1].StartsWith("--")) selftestOut = args[++i];
                }
                else if (a.StartsWith("--selftest=", StringComparison.OrdinalIgnoreCase))
                {
                    selftest = true;
                    selftestOut = a.Substring("--selftest=".Length);
                }
            }

            Bootstrap.EnableDpiAwareness();
            Bootstrap.Init();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (!selftest)
            {
                if (!SingleInstance.Acquire())
                {
                    SingleInstance.ActivateExisting();
                    return 0;
                }
            }

            Application.Run(new PrinterForm(capture, selftest, selftestOut));
            return ExitCode;
        }
    }
}
