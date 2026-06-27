import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../data/student_models.dart';

// Profile Provider
final studentProfileProvider = FutureProvider.family<StudentModel, int>((ref, studentId) async {
  final repository = ref.watch(studentRepositoryProvider);
  return repository.getStudentProfile(studentId);
});

// Sessions History Provider (with automatic refresh capability)
final studentSessionsProvider = FutureProvider.family<List<SessionModel>, int>((ref, studentId) async {
  final repository = ref.watch(studentRepositoryProvider);
  return repository.getStudentSessions(studentId);
});

// Certificates Provider
final studentCertificatesProvider = FutureProvider.family<List<CertificateModel>, int>((ref, studentId) async {
  final repository = ref.watch(studentRepositoryProvider);
  return repository.getStudentCertificates(studentId);
});

// Points Provider
final studentPointsProvider = FutureProvider.family<List<PointModel>, int>((ref, studentId) async {
  final repository = ref.watch(studentRepositoryProvider);
  return repository.getStudentPoints(studentId);
});

// Classmates Provider (for Peer Point selection list)
final halaqaClassmatesProvider = FutureProvider.family<List<StudentModel>, int>((ref, halaqaId) async {
  final repository = ref.watch(studentRepositoryProvider);
  return repository.getHalaqaClassmates(halaqaId);
});

// Peer Points Delegation Controller
class PeerPointsNotifier extends StateNotifier<AsyncValue<void>> {
  final Ref _ref;

  PeerPointsNotifier(this._ref) : super(const AsyncValue.data(null));

  Future<bool> sendPoints({
    required int targetStudentId,
    required int amount,
    required String reason,
    required String category,
    required int currentStudentId, // To refresh points list of sender
  }) async {
    state = const AsyncValue.loading();
    try {
      final repository = _ref.read(studentRepositoryProvider);
      await repository.awardPeerPoints(
        studentId: targetStudentId,
        amount: amount,
        reason: reason,
        category: category,
      );
      
      state = const AsyncValue.data(null);
      
      // Refresh points and profile lists for the student to reflect changes
      _ref.invalidate(studentPointsProvider(currentStudentId));
      _ref.invalidate(studentProfileProvider(currentStudentId));
      return true;
    } catch (e, st) {
      state = AsyncValue.error(e, st);
      return false;
    }
  }
}

final peerPointsControllerProvider = StateNotifierProvider<PeerPointsNotifier, AsyncValue<void>>((ref) {
  return PeerPointsNotifier(ref);
});
