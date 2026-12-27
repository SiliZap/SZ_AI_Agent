# Silizap CLI（首期试点）

这是 API、CLI、AI Skill 方案的最小可运行客户端。它不安装常驻连接器，也不保存平台管理员凭据。

```powershell
$env:SZ_API_URL = "https://你的平台/api/v2"
node .\bin\sz.js init --task <平台任务编号>
node .\bin\sz.js pair <平台任务页显示的一次性配对码>
node .\bin\sz.js telemetry '{"temp":26.5,"humidity":68}' --json
node .\bin\sz.js status --json
node .\bin\sz.js doctor --json
```

当前 pair 流程是试点实现。正式发布前要替换为浏览器授权回调，避免把配对码粘贴到任意脚本。配对码在任务创建时由平台生成，错误尝试有限制。
