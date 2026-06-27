import '../data/user_model.dart';

abstract class AuthRepository {
  Future<UserModel> login({
    required String username,
    required String password,
    required String role,
  });

  Future<void> logout();

  Future<UserModel?> getCachedUser();

  Future<bool> isAuthenticated();
}
