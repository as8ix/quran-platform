import 'package:freezed_annotation/freezed_annotation.dart';

part 'student_models.freezed.dart';
part 'student_models.g.dart';

@freezed
class StudentModel with _$StudentModel {
  const factory StudentModel({
    required int id,
    int? displayId,
    required String name,
    required String username,
    String? hifzProgress,
    int? currentHifzSurahId,
    @Default(0.0) double juzCount,
    String? reviewPlan,
    @Default(1.0) double dailyTargetPages,
    String? nationalId,
    String? phone,
    String? parentPhone,
    String? parentPhone2,
    String? nationality,
    String? studentNotes,
    String? feeStatusSummer,
    String? feeStatusTerm1,
    String? feeStatusTerm2,
    String? joinDate,
    @Default(false) bool canAwardPoints,
    int? familyId,
    int? halaqaId,
    HalaqaSummary? halaqa,
    FamilySummary? family,
  }) = _StudentModel;

  factory StudentModel.fromJson(Map<String, dynamic> json) => _$StudentModelFromJson(json);
}

@freezed
class HalaqaSummary with _$HalaqaSummary {
  const factory HalaqaSummary({
    required int id,
    required String name,
    String? logo,
    @Default(true) bool pointsEnabled,
    String? meetingLink,
    @Default(false) bool meetingIsActive,
    int? teacherId,
  }) = _HalaqaSummary;

  factory HalaqaSummary.fromJson(Map<String, dynamic> json) => _$HalaqaSummaryFromJson(json);
}

@freezed
class FamilySummary with _$FamilySummary {
  const factory FamilySummary({
    required int id,
    required String name,
  }) = _FamilySummary;

  factory FamilySummary.fromJson(Map<String, dynamic> json) => _$FamilySummaryFromJson(json);
}

@freezed
class SessionModel with _$SessionModel {
  const factory SessionModel({
    required int id,
    required int studentId,
    required String date,
    String? hifzSurah,
    int? hifzFromPage,
    int? hifzToPage,
    int? hifzFromAyah,
    int? hifzToAyah,
    String? murajaahFromSurah,
    int? murajaahFromAyah,
    String? murajaahToSurah,
    int? murajaahToAyah,
    double? pagesCount,
    String? resultString,
    String? notes,
    @Default(0) int errorsCount,
    @Default(0) int alertsCount,
    @Default(0.0) double cleanPagesCount,
    @Default(false) bool isGoalAchieved,
    int? quranicEventId,
    @Default(0) int hifzAlerts,
    @Default(0) int hifzErrors,
    @Default(0.0) double hifzCleanPages,
    int? minorMurajaahFromAyah,
    String? minorMurajaahFromSurah,
    int? minorMurajaahToAyah,
    String? minorMurajaahToSurah,
    @Default(0) int minorAlertsCount,
    @Default(0.0) double minorCleanPagesCount,
    @Default(0) int minorErrorsCount,
    String? hifzToSurah,
    @Default(false) bool isFinishedSurah,
    @Default(false) bool isExtraToday,
    TeacherSummary? teacher,
  }) = _SessionModel;

  factory SessionModel.fromJson(Map<String, dynamic> json) => _$SessionModelFromJson(json);
}

@freezed
class TeacherSummary with _$TeacherSummary {
  const factory TeacherSummary({
    required String name,
  }) = _TeacherSummary;

  factory TeacherSummary.fromJson(Map<String, dynamic> json) => _$TeacherSummaryFromJson(json);
}

@freezed
class CertificateModel with _$CertificateModel {
  const factory CertificateModel({
    required int id,
    required int studentId,
    int? teacherId,
    String? title,
    required int branchNumber,
    @Default('حضوري') String examType,
    required String examDate,
    required double grade,
    required String fileUrl,
    String? createdAt,
    TeacherSummary? teacher,
  }) = _CertificateModel;

  factory CertificateModel.fromJson(Map<String, dynamic> json) => _$CertificateModelFromJson(json);
}

@freezed
class PointModel with _$PointModel {
  const factory PointModel({
    required int id,
    required int studentId,
    required int amount,
    required String reason,
    required String category,
    required String createdAt,
  }) = _PointModel;

  factory PointModel.fromJson(Map<String, dynamic> json) => _$PointModelFromJson(json);
}
