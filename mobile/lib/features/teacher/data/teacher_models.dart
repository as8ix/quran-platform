import 'package:freezed_annotation/freezed_annotation.dart';
import '../../student/data/student_models.dart';

part 'teacher_models.freezed.dart';
part 'teacher_models.g.dart';

@freezed
class HalaqaModel with _$HalaqaModel {
  const factory HalaqaModel({
    required int id,
    required String name,
    String? logo,
    @Default(true) bool pointsEnabled,
    String? meetingLink,
    @Default(false) bool meetingIsActive,
    int? teacherId,
    TeacherSummary? teacher,
    List<TeacherSummary>? assistants,
    HalaqaSummary? mergedWith,
    List<HalaqaSummary>? mergedPartners,
    @JsonKey(name: '_count') HalaqaCount? count,
  }) = _HalaqaModel;

  factory HalaqaModel.fromJson(Map<String, dynamic> json) => _$HalaqaModelFromJson(json);
}

@freezed
class HalaqaCount with _$HalaqaCount {
  const factory HalaqaCount({
    @Default(0) int students,
  }) = _HalaqaCount;

  factory HalaqaCount.fromJson(Map<String, dynamic> json) => _$HalaqaCountFromJson(json);
}

@freezed
class AttendanceModel with _$AttendanceModel {
  const factory AttendanceModel({
    required int id,
    required int studentId,
    required String status,
    required String date,
    String? createdAt,
    String? updatedAt,
  }) = _AttendanceModel;

  factory AttendanceModel.fromJson(Map<String, dynamic> json) => _$AttendanceModelFromJson(json);
}

@freezed
class HolidayModel with _$HolidayModel {
  const factory HolidayModel({
    required int id,
    required String name,
    required String startDate,
    required String endDate,
    int? halaqaId,
  }) = _HolidayModel;

  factory HolidayModel.fromJson(Map<String, dynamic> json) => _$HolidayModelFromJson(json);
}

@freezed
class QuranicEventModel with _$QuranicEventModel {
  const factory QuranicEventModel({
    required int id,
    required String name,
    required String startDate,
    required String endDate,
    required bool isActive,
    required bool allowOpenTesting,
    List<TeacherSummary>? teachers,
  }) = _QuranicEventModel;

  factory QuranicEventModel.fromJson(Map<String, dynamic> json) => _$QuranicEventModelFromJson(json);
}
