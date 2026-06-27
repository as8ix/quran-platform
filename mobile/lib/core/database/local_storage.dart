import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive_flutter/hive_flutter.dart';

class LocalStorage {
  static const String _authBoxName = 'auth_box';
  static const String _cacheBoxName = 'cache_box';

  static const String _tokenSecureKey = 'jwt_auth_token';
  static const String _userDataKey = 'cached_user_data';
  
  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  late Box _authBox;
  late Box _cacheBox;

  Future<void> init() async {
    await Hive.initFlutter();
    _authBox = await Hive.openBox(_authBoxName);
    _cacheBox = await Hive.openBox(_cacheBoxName);
  }

  // --- Secure Storage (JWT Auth Token) ---
  Future<void> saveToken(String token) async {
    await _secureStorage.write(key: _tokenSecureKey, value: token);
    await _authBox.put('has_token', true); // Fast check
  }

  Future<String?> getToken() async {
    return await _secureStorage.read(key: _tokenSecureKey);
  }

  Future<void> clearAuth() async {
    await _secureStorage.delete(key: _tokenSecureKey);
    await _authBox.delete('has_token');
    await _authBox.delete(_userDataKey);
    await clearCache();
  }

  // --- User Profile/Data Storage ---
  Future<void> saveUserData(Map<String, dynamic> userData) async {
    final rawJson = jsonEncode(userData);
    await _authBox.put(_userDataKey, rawJson);
  }

  Map<String, dynamic>? getUserData() {
    final rawJson = _authBox.get(_userDataKey);
    if (rawJson != null) {
      try {
        return jsonDecode(rawJson) as Map<String, dynamic>;
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  // --- Offline JSON Caching Service ---
  Future<void> cacheData(String cacheKey, dynamic data) async {
    final rawJson = jsonEncode(data);
    await _cacheBox.put(cacheKey, rawJson);
  }

  dynamic getCachedData(String cacheKey) {
    final rawJson = _cacheBox.get(cacheKey);
    if (rawJson != null) {
      try {
        return jsonDecode(rawJson);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  Future<void> clearCache() async {
    await _cacheBox.clear();
  }
}
