import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../domain/auth_repository.dart';
import '../data/user_model.dart';
import '../../../core/providers/core_providers.dart';

class AuthController extends StateNotifier<AsyncValue<UserModel?>> {
  final AuthRepository _authRepository;

  AuthController(this._authRepository) : super(const AsyncValue.data(null)) {
    _checkInitialAuth();
  }

  Future<void> _checkInitialAuth() async {
    state = const AsyncValue.loading();
    try {
      final authenticated = await _authRepository.isAuthenticated();
      if (authenticated) {
        final user = await _authRepository.getCachedUser();
        state = AsyncValue.data(user);
      } else {
        state = const AsyncValue.data(null);
      }
    } catch (e, stack) {
      state = AsyncValue.error(e, stack);
    }
  }

  Future<void> login({
    required String username,
    required String password,
    required String role,
  }) async {
    state = const AsyncValue.loading();
    try {
      final user = await _authRepository.login(
        username: username,
        password: password,
        role: role,
      );
      state = AsyncValue.data(user);
    } catch (e, stack) {
      state = AsyncValue.error(e, stack);
    }
  }

  Future<void> logout() async {
    state = const AsyncValue.loading();
    try {
      await _authRepository.logout();
      state = const AsyncValue.data(null);
    } catch (e, stack) {
      state = AsyncValue.error(e, stack);
    }
  }
}

// Global Auth State Provider
final authStateProvider = StateNotifierProvider<AuthController, AsyncValue<UserModel?>>((ref) {
  final repo = ref.watch(authRepositoryProvider);
  return AuthController(repo);
});
