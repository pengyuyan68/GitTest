$ErrorActionPreference = 'Stop'
$workspacePath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stagePath = Join-Path ([System.IO.Path]::GetTempPath()) ('workbench-package-' + [Guid]::NewGuid().ToString('N'))
$projectPath = Join-Path $stagePath '个人工作台'
New-Item -ItemType Directory -Path $projectPath -Force | Out-Null
$excluded = @('node_modules', '.git', 'data', 'dist', 'test-results', 'playwright-report', 'artifacts')
function Copy-ProjectTree([string]$sourcePath, [string]$targetPath) {
    foreach ($entry in Get-ChildItem -LiteralPath $sourcePath -Force) {
        if ($entry.Name -in $excluded -or ($entry.Name -like '.env*' -and $entry.Name -ne '.env.example')) { continue }
        $destinationPath = Join-Path $targetPath $entry.Name
        if ($entry.PSIsContainer) {
            New-Item -ItemType Directory -Path $destinationPath -Force | Out-Null
            Copy-ProjectTree $entry.FullName $destinationPath
        } else { Copy-Item -LiteralPath $entry.FullName -Destination $destinationPath }
    }
}
Copy-ProjectTree $workspacePath $projectPath
$outputPath = Join-Path $workspacePath 'artifacts'
New-Item -ItemType Directory -Path $outputPath -Force | Out-Null
$zipPath = Join-Path $outputPath '个人工作台-v0.1.zip'
Compress-Archive -LiteralPath $projectPath -DestinationPath $zipPath -Force
$manifest = Get-ChildItem -LiteralPath $projectPath -Recurse -Force -File | ForEach-Object {
    @{path=$_.FullName.Substring($projectPath.Length + 1).Replace('\','/'); size=$_.Length; sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower()}
}
@{archive=$zipPath;files=@($manifest);archiveSha256=(Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLower()} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $outputPath 'manifest.json') -Encoding utf8
Write-Output ('已打包 ' + $manifest.Count + ' 个文件：' + $zipPath)
