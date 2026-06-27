// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'student_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_$StudentModelImpl _$$StudentModelImplFromJson(Map<String, dynamic> json) =>
    _$StudentModelImpl(
      id: (json['id'] as num).toInt(),
      displayId: (json['displayId'] as num?)?.toInt(),
      name: json['name'] as String,
      username: json['username'] as String,
      hifzProgress: json['hifzProgress'] as String?,
      currentHifzSurahId: (json['currentHifzSurahId'] as num?)?.toInt(),
      juzCount: (json['juzCount'] as num?)?.toDouble() ?? 0.0,
      reviewPlan: json['reviewPlan'] as String?,
      dailyTargetPages: (json['dailyTargetPages'] as num?)?.toDouble() ?? 1.0,
      nationalId: json['nationalId'] as String?,
      phone: json['phone'] as String?,
      parentPhone: json['parentPhone'] as String?,
      parentPhone2: json['parentPhone2'] as String?,
      nationality: json['nationality'] as String?,
      studentNotes: json['studentNotes'] as String?,
      feeStatusSummer: json['feeStatusSummer'] as String?,
      feeStatusTerm1: json['feeStatusTerm1'] as String?,
      feeStatusTerm2: json['feeStatusTerm2'] as String?,
      joinDate: json['joinDate'] as String?,
      canAwardPoints: json['canAwardPoints'] as bool? ?? false,
      familyId: (json['familyId'] as num?)?.toInt(),
      halaqaId: (json['halaqaId'] as num?)?.toInt(),
      halaqa: json['halaqa'] == null
          ? null
          : HalaqaSummary.fromJson(json['halaqa'] as Map<String, dynamic>),
      family: json['family'] == null
          ? null
          : FamilySummary.fromJson(json['family'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$$StudentModelImplToJson(_$StudentModelImpl instance) =>
    <String, dynamic>{
      'id': instance.id,
      'displayId': instance.displayId,
      'name': instance.name,
      'username': instance.username,
      'hifzProgress': instance.hifzProgress,
      'currentHifzSurahId': instance.currentHifzSurahId,
      'juzCount': instance.juzCount,
      'reviewPlan': instance.reviewPlan,
      'dailyTargetPages': instance.dailyTargetPages,
      'nationalId': instance.nationalId,
      'phone': instance.phone,
      'parentPhone': instance.parentPhone,
      'parentPhone2': instance.parentPhone2,
      'nationality': instance.nationality,
      'studentNotes': instance.studentNotes,
      'feeStatusSummer': instance.feeStatusSummer,
      'feeStatusTerm1': instance.feeStatusTerm1,
      'feeStatusTerm2': instance.feeStatusTerm2,
      'joinDate': instance.joinDate,
      'canAwardPoints': instance.canAwardPoints,
      'familyId': instance.familyId,
      'halaqaId': instance.halaqaId,
      'halaqa': instance.halaqa,
      'family': instance.family,
    };

_$HalaqaSummaryImpl _$$HalaqaSummaryImplFromJson(Map<String, dynamic> json) =>
    _$HalaqaSummaryImpl(
      id: (json['id'] as num).toInt(),
      name: json['name'] as String,
      logo: json['logo'] as String?,
      pointsEnabled: json['pointsEnabled'] as bool? ?? true,
      meetingLink: json['meetingLink'] as String?,
      meetingIsActive: json['meetingIsActive'] as bool? ?? false,
      teacherId: (json['teacherId'] as num?)?.toInt(),
    );

Map<String, dynamic> _$$HalaqaSummaryImplToJson(_$HalaqaSummaryImpl instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'logo': instance.logo,
      'pointsEnabled': instance.pointsEnabled,
      'meetingLink': instance.meetingLink,
      'meetingIsActive': instance.meetingIsActive,
      'teacherId': instance.teacherId,
    };

_$FamilySummaryImpl _$$FamilySummaryImplFromJson(Map<String, dynamic> json) =>
    _$FamilySummaryImpl(
      id: (json['id'] as num).toInt(),
      name: json['name'] as String,
    );

Map<String, dynamic> _$$FamilySummaryImplToJson(_$FamilySummaryImpl instance) =>
    <String, dynamic>{'id': instance.id, 'name': instance.name};

_$SessionModelImpl _$$SessionModelImplFromJson(Map<String, dynamic> json) =>
    _$SessionModelImpl(
      id: (json['id'] as num).toInt(),
      studentId: (json['studentId'] as num).toInt(),
      date: json['date'] as String,
      hifzSurah: json['hifzSurah'] as String?,
      hifzFromPage: (json['hifzFromPage'] as num?)?.toInt(),
      hifzToPage: (json['hifzToPage'] as num?)?.toInt(),
      hifzFromAyah: (json['hifzFromAyah'] as num?)?.toInt(),
      hifzToAyah: (json['hifzToAyah'] as num?)?.toInt(),
      murajaahFromSurah: json['murajaahFromSurah'] as String?,
      murajaahFromAyah: (json['murajaahFromAyah'] as num?)?.toInt(),
      murajaahToSurah: json['murajaahToSurah'] as String?,
      murajaahToAyah: (json['murajaahToAyah'] as num?)?.toInt(),
      pagesCount: (json['pagesCount'] as num?)?.toDouble(),
      resultString: json['resultString'] as String?,
      notes: json['notes'] as String?,
      errorsCount: (json['errorsCount'] as num?)?.toInt() ?? 0,
      alertsCount: (json['alertsCount'] as num?)?.toInt() ?? 0,
      cleanPagesCount: (json['cleanPagesCount'] as num?)?.toDouble() ?? 0.0,
      isGoalAchieved: json['isGoalAchieved'] as bool? ?? false,
      quranicEventId: (json['quranicEventId'] as num?)?.toInt(),
      hifzAlerts: (json['hifzAlerts'] as num?)?.toInt() ?? 0,
      hifzErrors: (json['hifzErrors'] as num?)?.toInt() ?? 0,
      hifzCleanPages: (json['hifzCleanPages'] as num?)?.toDouble() ?? 0.0,
      minorMurajaahFromAyah: (json['minorMurajaahFromAyah'] as num?)?.toInt(),
      minorMurajaahFromSurah: json['minorMurajaahFromSurah'] as String?,
      minorMurajaahToAyah: (json['minorMurajaahToAyah'] as num?)?.toInt(),
      minorMurajaahToSurah: json['minorMurajaahToSurah'] as String?,
      minorAlertsCount: (json['minorAlertsCount'] as num?)?.toInt() ?? 0,
      minorCleanPagesCount:
          (json['minorCleanPagesCount'] as num?)?.toDouble() ?? 0.0,
      minorErrorsCount: (json['minorErrorsCount'] as num?)?.toInt() ?? 0,
      hifzToSurah: json['hifzToSurah'] as String?,
      isFinishedSurah: json['isFinishedSurah'] as bool? ?? false,
      isExtraToday: json['isExtraToday'] as bool? ?? false,
      teacher: json['teacher'] == null
          ? null
          : TeacherSummary.fromJson(json['teacher'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$$SessionModelImplToJson(_$SessionModelImpl instance) =>
    <String, dynamic>{
      'id': instance.id,
      'studentId': instance.studentId,
      'date': instance.date,
      'hifzSurah': instance.hifzSurah,
      'hifzFromPage': instance.hifzFromPage,
      'hifzToPage': instance.hifzToPage,
      'hifzFromAyah': instance.hifzFromAyah,
      'hifzToAyah': instance.hifzToAyah,
      'murajaahFromSurah': instance.murajaahFromSurah,
      'murajaahFromAyah': instance.murajaahFromAyah,
      'murajaahToSurah': instance.murajaahToSurah,
      'murajaahToAyah': instance.murajaahToAyah,
      'pagesCount': instance.pagesCount,
      'resultString': instance.resultString,
      'notes': instance.notes,
      'errorsCount': instance.errorsCount,
      'alertsCount': instance.alertsCount,
      'cleanPagesCount': instance.cleanPagesCount,
      'isGoalAchieved': instance.isGoalAchieved,
      'quranicEventId': instance.quranicEventId,
      'hifzAlerts': instance.hifzAlerts,
      'hifzErrors': instance.hifzErrors,
      'hifzCleanPages': instance.hifzCleanPages,
      'minorMurajaahFromAyah': instance.minorMurajaahFromAyah,
      'minorMurajaahFromSurah': instance.minorMurajaahFromSurah,
      'minorMurajaahToAyah': instance.minorMurajaahToAyah,
      'minorMurajaahToSurah': instance.minorMurajaahToSurah,
      'minorAlertsCount': instance.minorAlertsCount,
      'minorCleanPagesCount': instance.minorCleanPagesCount,
      'minorErrorsCount': instance.minorErrorsCount,
      'hifzToSurah': instance.hifzToSurah,
      'isFinishedSurah': instance.isFinishedSurah,
      'isExtraToday': instance.isExtraToday,
      'teacher': instance.teacher,
    };

_$TeacherSummaryImpl _$$TeacherSummaryImplFromJson(Map<String, dynamic> json) =>
    _$TeacherSummaryImpl(name: json['name'] as String);

Map<String, dynamic> _$$TeacherSummaryImplToJson(
  _$TeacherSummaryImpl instance,
) => <String, dynamic>{'name': instance.name};

_$CertificateModelImpl _$$CertificateModelImplFromJson(
  Map<String, dynamic> json,
) => _$CertificateModelImpl(
  id: (json['id'] as num).toInt(),
  studentId: (json['studentId'] as num).toInt(),
  teacherId: (json['teacherId'] as num?)?.toInt(),
  title: json['title'] as String?,
  branchNumber: (json['branchNumber'] as num).toInt(),
  examType: json['examType'] as String? ?? 'حضوري',
  examDate: json['examDate'] as String,
  grade: (json['grade'] as num).toDouble(),
  fileUrl: json['fileUrl'] as String,
  createdAt: json['createdAt'] as String?,
  teacher: json['teacher'] == null
      ? null
      : TeacherSummary.fromJson(json['teacher'] as Map<String, dynamic>),
);

Map<String, dynamic> _$$CertificateModelImplToJson(
  _$CertificateModelImpl instance,
) => <String, dynamic>{
  'id': instance.id,
  'studentId': instance.studentId,
  'teacherId': instance.teacherId,
  'title': instance.title,
  'branchNumber': instance.branchNumber,
  'examType': instance.examType,
  'examDate': instance.examDate,
  'grade': instance.grade,
  'fileUrl': instance.fileUrl,
  'createdAt': instance.createdAt,
  'teacher': instance.teacher,
};

_$PointModelImpl _$$PointModelImplFromJson(Map<String, dynamic> json) =>
    _$PointModelImpl(
      id: (json['id'] as num).toInt(),
      studentId: (json['studentId'] as num).toInt(),
      amount: (json['amount'] as num).toInt(),
      reason: json['reason'] as String,
      category: json['category'] as String,
      createdAt: json['createdAt'] as String,
    );

Map<String, dynamic> _$$PointModelImplToJson(_$PointModelImpl instance) =>
    <String, dynamic>{
      'id': instance.id,
      'studentId': instance.studentId,
      'amount': instance.amount,
      'reason': instance.reason,
      'category': instance.category,
      'createdAt': instance.createdAt,
    };
