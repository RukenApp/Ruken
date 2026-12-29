// Runs Links against apps/phone/links.tsv, on a Mac and without a phone: scripts/iphone-tests.sh.
import Foundation

@main
struct LinksTest {
    static func main() throws {
        let links = Links(site: URL(string: "https://ruken.io")!)
        var ran = 0, wrong = 0
        for line in try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8).split(separator: "\n") where !line.hasPrefix("#") {
            let part = line.split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
            let got: String
            switch part[0] {
            case "page": got = links.page(part[1])?.absoluteString ?? "-"
            case "where": got = links.place(part[1]).rawValue
            // iOS asks the person itself for any site that isn't ours, and a game's frame may not ask at all.
            default: continue
            }
            ran += 1
            if got != part[2] {
                wrong += 1
                print("\(line)\n  got \(got)")
            }
        }
        print("links: \(ran) ran, \(wrong) wrong")
        exit(ran > 30 && wrong == 0 ? 0 : 1)
    }
}
