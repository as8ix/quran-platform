import '../../../core/network/api_client.dart';
import '../../student/data/student_models.dart';
import '../domain/teacher_repository.dart';
import 'teacher_models.dart';

class TeacherRepositoryImpl implements TeacherRepository {
  final ApiClient _apiClient;

  TeacherRepositoryImpl(this._apiClient);

  @override
  Future<List<HalaqaModel>> fetchHalaqas(int teacherId) async {
    final response = await _apiClient.get('/halaqas', queryParameters: {
      'teacherId': teacherId.toString(),
    });
    final List<dynamic> list = response.data;
    return list.map((json) => HalaqaModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<List<StudentModel>> fetchStudents({int? teacherId, int? halaqaId, String? juzFilter}) async {
    final Map<String, String> queryParams = {};
    if (teacherId != null) queryParams['teacherId'] = teacherId.toString();
    if (halaqaId != null) queryParams['halaqaId'] = halaqaId.toString();
    if (juzFilter != null && juzFilter != 'all') queryParams['juzFilter'] = juzFilter;

    final response = await _apiClient.get('/students', queryParameters: queryParams);
    final List<dynamic> list = response.data;
    return list.map((json) => StudentModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<Map<String, List<StudentModel>>> fetchMergedStudents(int halaqaId) async {
    final response = await _apiClient.get('/halaqas/$halaqaId/merged-students');
    final Map<String, dynamic> data = response.data as Map<String, dynamic>;
    
    final Map<String, List<StudentModel>> result = {};
    
    if (data.containsKey('mergedHalaqas') && data['mergedHalaqas'] != null) {
      final List<dynamic> mergedList = data['mergedHalaqas'];
      for (final h in mergedList) {
        final Map<String, dynamic> halaqaMap = h as Map<String, dynamic>;
        final String name = halaqaMap['name'] as String;
        final List<dynamic> studentsList = halaqaMap['students'] as List<dynamic>;
        
        result[name] = studentsList.map((s) => StudentModel.fromJson(s as Map<String, dynamic>)).toList();
      }
    } else if (data.containsKey('mergedHalaqaName') && data['mergedHalaqaName'] != null) {
      final String name = data['mergedHalaqaName'] as String;
      final List<dynamic> studentsList = data['students'] as List<dynamic>;
      result[name] = studentsList.map((s) => StudentModel.fromJson(s as Map<String, dynamic>)).toList();
    }
    
    return result;
  }

  @override
  Future<List<SessionModel>> fetchRecentSessions(int teacherId, {int limit = 9, bool today = true}) async {
    final response = await _apiClient.get('/sessions', queryParameters: {
      'teacherId': teacherId.toString(),
      'limit': limit.toString(),
      'today': today.toString(),
    });
    final List<dynamic> list = response.data;
    return list.map((json) => SessionModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<void> updateMeetingLink(int halaqaId, {required String meetingLink, required bool meetingIsActive}) async {
    await _apiClient.put('/halaqas/$halaqaId/meeting', data: {
      'meetingLink': meetingLink,
      'meetingIsActive': meetingIsActive,
    });
  }

  @override
  Future<void> resetStudentPassword({required int studentId, required String newPassword}) async {
    await _apiClient.post('/students/reset-password', data: {
      'studentId': studentId,
      'newPassword': newPassword,
    });
  }

  @override
  Future<void> saveStudent(Map<String, dynamic> body, {int? studentId}) async {
    if (studentId != null) {
      await _apiClient.put('/students', data: body);
    } else {
      await _apiClient.post('/students', data: body);
    }
  }

  @override
  Future<List<HolidayModel>> fetchHolidays() async {
    final response = await _apiClient.get('/holidays');
    final List<dynamic> list = response.data;
    return list.map((json) => HolidayModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<List<AttendanceModel>> fetchAttendance(String date) async {
    final response = await _apiClient.get('/attendance', queryParameters: {
      'date': date,
    });
    final List<dynamic> list = response.data;
    return list.map((json) => AttendanceModel.fromJson(json as Map<String, dynamic>)).toList();
  }

  @override
  Future<void> saveAttendance(List<Map<String, dynamic>> attendanceData) async {
    await _apiClient.post('/attendance', data: {
      'attendanceData': attendanceData,
    });
  }

  @override
  Future<void> saveSession(Map<String, dynamic> sessionData, {int? sessionId}) async {
    if (sessionId != null) {
      await _apiClient.put('/sessions/$sessionId', data: sessionData);
    } else {
      await _apiClient.post('/sessions', data: sessionData);
    }
  }

  @override
  Future<void> deleteSession(int sessionId) async {
    await _apiClient.delete('/sessions/$sessionId');
  }

  @override
  Future<void> deleteStudent(int studentId) async {
    await _apiClient.delete('/students', queryParameters: {
      'id': studentId.toString(),
    });
  }

  @override
  Future<QuranicEventModel?> fetchActiveEvent() async {
    final response = await _apiClient.get('/quranic-events', queryParameters: {
      'activeOnly': 'true',
    });
    final List<dynamic> list = response.data;
    if (list.isEmpty) return null;
    return QuranicEventModel.fromJson(list.first as Map<String, dynamic>);
  }
}
