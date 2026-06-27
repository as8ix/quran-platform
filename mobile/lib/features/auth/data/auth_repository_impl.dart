import 'dart:developer' as dev;
import '../../../core/network/api_client.dart';
import '../../../core/database/local_storage.dart';
import '../domain/auth_repository.dart';
import 'user_model.dart';

class AuthRepositoryImpl implements AuthRepository {
  final ApiClient _apiClient;
  final LocalStorage _localStorage;

  AuthRepositoryImpl(this._apiClient, this._localStorage);

  @override
  Future<UserModel> login({
    required String username,
    required String password,
    required String role,
  }) async {
    try {
      final response = await _apiClient.post(
        '/auth/login',
        data: {
          'username': username,
          'password': password,
          'role': role,
        },
      );

      final json = response.data as Map<String, dynamic>;
      final user = UserModel.fromJson(json);

      // Save credentials locally
      if (user.token != null) {
        await _localStorage.saveToken(user.token!);
      }
      await _localStorage.saveUserData(json);

      return user;
    } catch (e) {
      dev.log('Login error in repository: $e');
      rethrow;
    }
  }

  @override
  Future<void> logout() async {
    try {
      // Opt-in backend logout endpoint support
      await _apiClient.post('/auth/logout').catchError((e) {
        dev.log('Silent backend logout error: $e');
        return e;
      });
    } finally {
      await _localStorage.clearAuth();
    }
  }

  @override
  Future<UserModel?> getCachedUser() async {
    final data = _localStorage.getUserData();
    if (data != null) {
      return UserModel.fromJson(data);
    }
    return null;
  }

  @override
  Future<bool> isAuthenticated() async {
    final token = await _localStorage.getToken();
    final data = _localStorage.getUserData();
    return token != null && data != null;
  }
}
