import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../database/local_storage.dart';
import '../network/api_client.dart';
import '../routing/app_router.dart';
import '../../features/auth/domain/auth_repository.dart';
import '../../features/auth/data/auth_repository_impl.dart';
import '../../features/student/domain/student_repository.dart';
import '../../features/student/data/student_repository_impl.dart';
import '../../features/teacher/domain/teacher_repository.dart';
import '../../features/teacher/data/teacher_repository_impl.dart';

// --- Base Core Providers ---

// Local Storage is initialized before runApp, so it is overridden in the provider container
final localStorageProvider = Provider<LocalStorage>((ref) {
  throw UnimplementedError('localStorageProvider is not yet initialized.');
});

final apiClientProvider = Provider<ApiClient>((ref) {
  final storage = ref.watch(localStorageProvider);
  return ApiClient(storage);
});

final appRouterProvider = Provider<AppRouter>((ref) {
  final storage = ref.watch(localStorageProvider);
  return AppRouter(storage);
});

// --- Feature Repositories ---

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  final storage = ref.watch(localStorageProvider);
  return AuthRepositoryImpl(api, storage);
});

final studentRepositoryProvider = Provider<StudentRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  return StudentRepositoryImpl(api);
});

final teacherRepositoryProvider = Provider<TeacherRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  return TeacherRepositoryImpl(api);
});


