// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CalendarioCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "CalendarioCore", targets: ["CalendarioCore"])],
    targets: [
        .target(name: "CalendarioCore"),
        .testTarget(name: "CalendarioCoreTests", dependencies: ["CalendarioCore"]),
    ]
)
