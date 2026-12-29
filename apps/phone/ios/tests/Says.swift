// Whether a picture of the phone says these words: scripts/iphone-tests.sh. The app's own screen asks nothing of the site, so
// this is how a script sees it.
import Foundation
import Vision

let look = VNRecognizeTextRequest()
try VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1])).perform([look])
let words = (look.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
if words.contains(CommandLine.arguments[2]) { exit(0) }
print("the phone says: \(words)")
exit(1)
