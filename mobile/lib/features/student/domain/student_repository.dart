import '../data/student_models.dart';

abstract class StudentRepository {
  Future<StudentModel> getStudentProfile(int studentId);
  Future<List<SessionModel>> getStudentSessions(int studentId, {int page, int limit});
  Future<List<CertificateModel>> getStudentCertificates(int studentId);
  Future<List<PointModel>> getStudentPoints(int studentId);
  Future<void> awardPeerPoints({
    required int studentId,
    required int amount,
    required String reason,
    required String category,
  });
  Future<List<StudentModel>> getHalaqaClassmates(int halaqaId);
}
