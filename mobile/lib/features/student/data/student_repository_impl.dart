import '../../../core/network/api_client.dart';
import '../domain/student_repository.dart';
import 'student_models.dart';

class StudentRepositoryImpl implements StudentRepository {
  final ApiClient _apiClient;

  StudentRepositoryImpl(this._apiClient);

  @override
  Future<StudentModel> getStudentProfile(int studentId) async {
    final response = await _apiClient.get('/students', queryParameters: {
      'id': studentId.toString(),
      'full': 'true',
    });
    
    final List<dynamic> list = response.data;
    if (list.isEmpty) {
      throw const ApiException('لم يتم العثور على بيانات هذا الطالب.');
    }
    return StudentModel.fromJson(list.first as Map<String, dynamic>);
  }

  @override
  Future<List<SessionModel>> getStudentSessions(int studentId, {int page = 1, int limit = 50}) async {
    final response = await _apiClient.get('/sessions', queryParameters: {
      'studentId': studentId.toString(),
      'page': page.toString(),
      'limit': limit.toString(),
    });
    
    final List<dynamic> list = response.data;
    return list.map((json) => SessionModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<List<CertificateModel>> getStudentCertificates(int studentId) async {
    final response = await _apiClient.get('/certificates', queryParameters: {
      'studentId': studentId.toString(),
    });
    
    final List<dynamic> list = response.data;
    return list.map((json) => CertificateModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<List<PointModel>> getStudentPoints(int studentId) async {
    final response = await _apiClient.get('/points', queryParameters: {
      'studentId': studentId.toString(),
    });
    
    final List<dynamic> list = response.data;
    return list.map((json) => PointModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<void> awardPeerPoints({
    required int studentId,
    required int amount,
    required String reason,
    required String category,
  }) async {
    await _apiClient.post('/points', data: {
      'studentId': studentId,
      'amount': amount,
      'reason': reason,
      'category': category,
    });
  }

  @override
  Future<List<StudentModel>> getHalaqaClassmates(int halaqaId) async {
    final response = await _apiClient.get('/students', queryParameters: {
      'halaqaId': halaqaId.toString(),
    });
    
    final List<dynamic> list = response.data;
    return list.map((json) => StudentModel.fromJson(json as Map<String, dynamic>)).toList();
  }
}
