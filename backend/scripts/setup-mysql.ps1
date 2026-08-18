# GiveBlood — MySQL / MariaDB setup (Windows)
# Run from backend/:  powershell -ExecutionPolicy Bypass -File scripts/setup-mysql.ps1

$ErrorActionPreference = "Stop"

$mysqlCandidates = @(
    "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe",
    "C:\xampp\mysql\bin\mysql.exe",
    "C:\Program Files\MariaDB*\bin\mysql.exe"
)

$mysql = $null
foreach ($path in $mysqlCandidates) {
    $resolved = Get-Item $path -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($resolved) { $mysql = $resolved.FullName; break }
}

if (-not $mysql) {
    Write-Host "mysql.exe not found. Install MySQL (winget install Oracle.MySQL) or start XAMPP MySQL."
    exit 1
}

Write-Host "Using: $mysql"

$sql = @"
CREATE DATABASE IF NOT EXISTS giveblood CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'giveblood'@'localhost' IDENTIFIED BY 'giveblood';
GRANT ALL PRIVILEGES ON giveblood.* TO 'giveblood'@'localhost';
FLUSH PRIVILEGES;
"@

# Try root with empty password (XAMPP / dev default), then prompt if needed
& $mysql -u root -h 127.0.0.1 -P 3306 -e $sql
if ($LASTEXITCODE -ne 0) {
    Write-Host "Root login failed. Run manually:"
    Write-Host "  mysql -u root -p -e `"CREATE DATABASE giveblood; ...`""
    exit 1
}

Write-Host "Database 'giveblood' and user 'giveblood' ready."
Write-Host "Next: npm run db:setup && npm run dev"
