$ErrorActionPreference = 'Stop'

try {
    $game = Join-Path $PSScriptRoot 'Play-Silver-City.html'
    if (-not (Test-Path -LiteralPath $game -PathType Leaf)) {
        Add-Type -AssemblyName System.Windows.Forms
        $picker = New-Object System.Windows.Forms.OpenFileDialog
        try {
            $picker.Title = 'Select your existing Silver City game'
            $picker.Filter = 'Silver City game (Play-Silver-City.html)|Play-Silver-City.html'
            if ($picker.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) {
                Write-Host 'No game selected. No shortcut was created.'
                exit 0
            }
            $game = $picker.FileName
        } finally {
            $picker.Dispose()
        }
    }

    $desktop = [Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)
    if (-not (Test-Path -LiteralPath $desktop -PathType Container)) {
        throw 'Windows could not locate your desktop folder.'
    }

    $iconDirectory = Join-Path $env:LOCALAPPDATA 'SilverCity3D'
    New-Item -ItemType Directory -Path $iconDirectory -Force | Out-Null
    $icon = Join-Path $iconDirectory 'Silver-City.ico'
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Silver-City.ico') -Destination $icon -Force

    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut((Join-Path $desktop 'Silver City 3D.lnk'))
    $shortcut.TargetPath = $game
    $shortcut.WorkingDirectory = [System.IO.Path]::GetDirectoryName($game)
    $shortcut.IconLocation = "$icon,0"
    $shortcut.Description = 'Play Silver City 3D'
    $shortcut.Save()

    Write-Host 'Silver City 3D is ready on your desktop.'
} catch {
    Write-Host ('Could not create the shortcut. ' + $_.Exception.Message)
    exit 1
}
