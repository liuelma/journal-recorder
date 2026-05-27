import Foundation
import Security

public enum APIKeyType: String {
    case openAI = "com.journalrecorder.openai-key"
    case anthropic = "com.journalrecorder.anthropic-key"
}

public enum KeychainError: Error {
    case unhandledError(status: OSStatus)
    case notFound
    case unexpectedData
}

public final class KeychainService {
    public static let shared = KeychainService()
    private init() {}

    public func save(key: APIKeyType, value: String) throws {
        guard let data = value.data(using: .utf8) else { return }

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: key.rawValue,
            kSecValueData as String: data
        ]

        SecItemDelete(query as CFDictionary)

        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else {
            throw KeychainError.unhandledError(status: status)
        }
    }

    public func load(key: APIKeyType) throws -> String {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: key.rawValue,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]

        var dataTypeRef: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &dataTypeRef)

        switch status {
        case errSecSuccess:
            guard let data = dataTypeRef as? Data,
                  let value = String(data: data, encoding: .utf8) else {
                throw KeychainError.unexpectedData
            }
            return value
        case errSecItemNotFound:
            throw KeychainError.notFound
        default:
            throw KeychainError.unhandledError(status: status)
        }
    }

    public func delete(key: APIKeyType) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: key.rawValue
        ]
        SecItemDelete(query as CFDictionary)
    }

    public func hasKey(_ key: APIKeyType) -> Bool {
        (try? load(key: key)) != nil
    }
}
