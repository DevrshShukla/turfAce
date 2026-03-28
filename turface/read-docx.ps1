Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-DocxText($path) {
    if (-not (Test-Path $path)) { return "File not found: $path" }
    $tempDir = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
    [System.IO.Compression.ZipFile]::ExtractToDirectory($path, $tempDir)
    $xmlContent = Get-Content -Path (Join-Path $tempDir "word\document.xml") -Raw
    $text = ($xmlContent -replace '<[^>]+>', ' ') -replace '\s+', ' '
    Remove-Item -Path $tempDir -Recurse -Force
    return $text.Trim()
}

Write-Output "=== USER GUIDE ==="
Read-DocxText "d:\Coding Meterial\Hackthons\Charusat\Code\TURFACE_User_Guide_v1.0.docx"
Write-Output "=== OWNER GUIDE ==="
Read-DocxText "d:\Coding Meterial\Hackthons\Charusat\Code\TURFACE_Owner_Guide_v1.0.docx"
