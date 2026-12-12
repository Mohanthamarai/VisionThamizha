Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SetOutputToWaveFile("test_en_speech.wav")
$synth.Speak("Vision Thamizha is an automated fake news and deepfake verification system.")
$synth.Dispose()
Write-Host "Generated test_en_speech.wav"

