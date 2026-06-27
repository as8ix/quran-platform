import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../student/data/student_models.dart';
import '../../student/presentation/student_controller.dart';
import '../data/teacher_models.dart';

// Halaqas Provider
final teacherHalaqasProvider = FutureProvider.family<List<HalaqaModel>, int>((ref, teacherId) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchHalaqas(teacherId);
});

// Students Registry Provider
final teacherStudentsProvider = FutureProvider.family<List<StudentModel>, int>((ref, teacherId) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchStudents(teacherId: teacherId);
});

// Merged Students Provider
final teacherMergedStudentsProvider = FutureProvider.family<Map<String, List<StudentModel>>, int>((ref, halaqaId) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchMergedStudents(halaqaId);
});

// Recent Sessions Provider
final teacherRecentSessionsProvider = FutureProvider.family<List<SessionModel>, int>((ref, teacherId) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchRecentSessions(teacherId);
});

// Holidays Provider
final holidaysProvider = FutureProvider<List<HolidayModel>>((ref) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchHolidays();
});

// Active Event Provider
final activeEventProvider = FutureProvider<QuranicEventModel?>((ref) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchActiveEvent();
});

// Attendance Provider
final attendanceProvider = FutureProvider.family<List<AttendanceModel>, String>((ref, date) async {
  final repository = ref.watch(teacherRepositoryProvider);
  return repository.fetchAttendance(date);
});

// Teacher Actions State Notifier
class TeacherActionNotifier extends StateNotifier<AsyncValue<void>> {
  final Ref _ref;
  TeacherActionNotifier(this._ref) : super(const AsyncValue.data(null));

  Future<bool> updateMeetingLink({
    required int halaqaId,
    required String meetingLink,
    required bool meetingIsActive,
    required int teacherId,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.updateMeetingLink(halaqaId, meetingLink: meetingLink, meetingIsActive: meetingIsActive);
      state = const AsyncValue.data(null);
      _ref.invalidate(teacherHalaqasProvider(teacherId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> resetStudentPassword({
    required int studentId,
    required String newPassword,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.resetStudentPassword(studentId: studentId, newPassword: newPassword);
      state = const AsyncValue.data(null);
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> saveStudent({
    required Map<String, dynamic> body,
    int? studentId,
    required int teacherId,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.saveStudent(body, studentId: studentId);
      state = const AsyncValue.data(null);
      _ref.invalidate(teacherStudentsProvider(teacherId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> deleteStudent({
    required int studentId,
    required int teacherId,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.deleteStudent(studentId);
      state = const AsyncValue.data(null);
      _ref.invalidate(teacherStudentsProvider(teacherId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> saveAttendance({
    required List<Map<String, dynamic>> attendanceData,
    required String date,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.saveAttendance(attendanceData);
      state = const AsyncValue.data(null);
      _ref.invalidate(attendanceProvider(date));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> saveSession({
    required Map<String, dynamic> sessionData,
    int? sessionId,
    required int teacherId,
    required int studentId,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.saveSession(sessionData, sessionId: sessionId);
      state = const AsyncValue.data(null);
      
      _ref.invalidate(teacherRecentSessionsProvider(teacherId));
      _ref.invalidate(studentProfileProvider(studentId));
      _ref.invalidate(studentSessionsProvider(studentId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<bool> deleteSession({
    required int sessionId,
    required int teacherId,
    required int studentId,
  }) async {
    state = const AsyncValue.loading();
    try {
      final repo = _ref.read(teacherRepositoryProvider);
      await repo.deleteSession(sessionId);
      state = const AsyncValue.data(null);
      _ref.invalidate(teacherRecentSessionsProvider(teacherId));
      _ref.invalidate(studentProfileProvider(studentId));
      _ref.invalidate(studentSessionsProvider(studentId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }
}

final teacherActionControllerProvider = StateNotifierProvider<TeacherActionNotifier, AsyncValue<void>>((ref) {
  return TeacherActionNotifier(ref);
});
