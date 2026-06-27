// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'student_models.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

T _$identity<T>(T value) => value;

final _privateConstructorUsedError = UnsupportedError(
  'It seems like you constructed your class using `MyClass._()`. This constructor is only meant to be used by freezed and you are not supposed to need it nor use it.\nPlease check the documentation here for more information: https://github.com/rrousselGit/freezed#adding-getters-and-methods-to-our-models',
);

StudentModel _$StudentModelFromJson(Map<String, dynamic> json) {
  return _StudentModel.fromJson(json);
}

/// @nodoc
mixin _$StudentModel {
  int get id => throw _privateConstructorUsedError;
  int? get displayId => throw _privateConstructorUsedError;
  String get name => throw _privateConstructorUsedError;
  String get username => throw _privateConstructorUsedError;
  String? get hifzProgress => throw _privateConstructorUsedError;
  int? get currentHifzSurahId => throw _privateConstructorUsedError;
  double get juzCount => throw _privateConstructorUsedError;
  String? get reviewPlan => throw _privateConstructorUsedError;
  double get dailyTargetPages => throw _privateConstructorUsedError;
  String? get nationalId => throw _privateConstructorUsedError;
  String? get phone => throw _privateConstructorUsedError;
  String? get parentPhone => throw _privateConstructorUsedError;
  String? get parentPhone2 => throw _privateConstructorUsedError;
  String? get nationality => throw _privateConstructorUsedError;
  String? get studentNotes => throw _privateConstructorUsedError;
  String? get feeStatusSummer => throw _privateConstructorUsedError;
  String? get feeStatusTerm1 => throw _privateConstructorUsedError;
  String? get feeStatusTerm2 => throw _privateConstructorUsedError;
  String? get joinDate => throw _privateConstructorUsedError;
  bool get canAwardPoints => throw _privateConstructorUsedError;
  int? get familyId => throw _privateConstructorUsedError;
  int? get halaqaId => throw _privateConstructorUsedError;
  HalaqaSummary? get halaqa => throw _privateConstructorUsedError;
  FamilySummary? get family => throw _privateConstructorUsedError;

  /// Serializes this StudentModel to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $StudentModelCopyWith<StudentModel> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $StudentModelCopyWith<$Res> {
  factory $StudentModelCopyWith(
    StudentModel value,
    $Res Function(StudentModel) then,
  ) = _$StudentModelCopyWithImpl<$Res, StudentModel>;
  @useResult
  $Res call({
    int id,
    int? displayId,
    String name,
    String username,
    String? hifzProgress,
    int? currentHifzSurahId,
    double juzCount,
    String? reviewPlan,
    double dailyTargetPages,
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
    bool canAwardPoints,
    int? familyId,
    int? halaqaId,
    HalaqaSummary? halaqa,
    FamilySummary? family,
  });

  $HalaqaSummaryCopyWith<$Res>? get halaqa;
  $FamilySummaryCopyWith<$Res>? get family;
}

/// @nodoc
class _$StudentModelCopyWithImpl<$Res, $Val extends StudentModel>
    implements $StudentModelCopyWith<$Res> {
  _$StudentModelCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? displayId = freezed,
    Object? name = null,
    Object? username = null,
    Object? hifzProgress = freezed,
    Object? currentHifzSurahId = freezed,
    Object? juzCount = null,
    Object? reviewPlan = freezed,
    Object? dailyTargetPages = null,
    Object? nationalId = freezed,
    Object? phone = freezed,
    Object? parentPhone = freezed,
    Object? parentPhone2 = freezed,
    Object? nationality = freezed,
    Object? studentNotes = freezed,
    Object? feeStatusSummer = freezed,
    Object? feeStatusTerm1 = freezed,
    Object? feeStatusTerm2 = freezed,
    Object? joinDate = freezed,
    Object? canAwardPoints = null,
    Object? familyId = freezed,
    Object? halaqaId = freezed,
    Object? halaqa = freezed,
    Object? family = freezed,
  }) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            displayId: freezed == displayId
                ? _value.displayId
                : displayId // ignore: cast_nullable_to_non_nullable
                      as int?,
            name: null == name
                ? _value.name
                : name // ignore: cast_nullable_to_non_nullable
                      as String,
            username: null == username
                ? _value.username
                : username // ignore: cast_nullable_to_non_nullable
                      as String,
            hifzProgress: freezed == hifzProgress
                ? _value.hifzProgress
                : hifzProgress // ignore: cast_nullable_to_non_nullable
                      as String?,
            currentHifzSurahId: freezed == currentHifzSurahId
                ? _value.currentHifzSurahId
                : currentHifzSurahId // ignore: cast_nullable_to_non_nullable
                      as int?,
            juzCount: null == juzCount
                ? _value.juzCount
                : juzCount // ignore: cast_nullable_to_non_nullable
                      as double,
            reviewPlan: freezed == reviewPlan
                ? _value.reviewPlan
                : reviewPlan // ignore: cast_nullable_to_non_nullable
                      as String?,
            dailyTargetPages: null == dailyTargetPages
                ? _value.dailyTargetPages
                : dailyTargetPages // ignore: cast_nullable_to_non_nullable
                      as double,
            nationalId: freezed == nationalId
                ? _value.nationalId
                : nationalId // ignore: cast_nullable_to_non_nullable
                      as String?,
            phone: freezed == phone
                ? _value.phone
                : phone // ignore: cast_nullable_to_non_nullable
                      as String?,
            parentPhone: freezed == parentPhone
                ? _value.parentPhone
                : parentPhone // ignore: cast_nullable_to_non_nullable
                      as String?,
            parentPhone2: freezed == parentPhone2
                ? _value.parentPhone2
                : parentPhone2 // ignore: cast_nullable_to_non_nullable
                      as String?,
            nationality: freezed == nationality
                ? _value.nationality
                : nationality // ignore: cast_nullable_to_non_nullable
                      as String?,
            studentNotes: freezed == studentNotes
                ? _value.studentNotes
                : studentNotes // ignore: cast_nullable_to_non_nullable
                      as String?,
            feeStatusSummer: freezed == feeStatusSummer
                ? _value.feeStatusSummer
                : feeStatusSummer // ignore: cast_nullable_to_non_nullable
                      as String?,
            feeStatusTerm1: freezed == feeStatusTerm1
                ? _value.feeStatusTerm1
                : feeStatusTerm1 // ignore: cast_nullable_to_non_nullable
                      as String?,
            feeStatusTerm2: freezed == feeStatusTerm2
                ? _value.feeStatusTerm2
                : feeStatusTerm2 // ignore: cast_nullable_to_non_nullable
                      as String?,
            joinDate: freezed == joinDate
                ? _value.joinDate
                : joinDate // ignore: cast_nullable_to_non_nullable
                      as String?,
            canAwardPoints: null == canAwardPoints
                ? _value.canAwardPoints
                : canAwardPoints // ignore: cast_nullable_to_non_nullable
                      as bool,
            familyId: freezed == familyId
                ? _value.familyId
                : familyId // ignore: cast_nullable_to_non_nullable
                      as int?,
            halaqaId: freezed == halaqaId
                ? _value.halaqaId
                : halaqaId // ignore: cast_nullable_to_non_nullable
                      as int?,
            halaqa: freezed == halaqa
                ? _value.halaqa
                : halaqa // ignore: cast_nullable_to_non_nullable
                      as HalaqaSummary?,
            family: freezed == family
                ? _value.family
                : family // ignore: cast_nullable_to_non_nullable
                      as FamilySummary?,
          )
          as $Val,
    );
  }

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @pragma('vm:prefer-inline')
  $HalaqaSummaryCopyWith<$Res>? get halaqa {
    if (_value.halaqa == null) {
      return null;
    }

    return $HalaqaSummaryCopyWith<$Res>(_value.halaqa!, (value) {
      return _then(_value.copyWith(halaqa: value) as $Val);
    });
  }

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @pragma('vm:prefer-inline')
  $FamilySummaryCopyWith<$Res>? get family {
    if (_value.family == null) {
      return null;
    }

    return $FamilySummaryCopyWith<$Res>(_value.family!, (value) {
      return _then(_value.copyWith(family: value) as $Val);
    });
  }
}

/// @nodoc
abstract class _$$StudentModelImplCopyWith<$Res>
    implements $StudentModelCopyWith<$Res> {
  factory _$$StudentModelImplCopyWith(
    _$StudentModelImpl value,
    $Res Function(_$StudentModelImpl) then,
  ) = __$$StudentModelImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({
    int id,
    int? displayId,
    String name,
    String username,
    String? hifzProgress,
    int? currentHifzSurahId,
    double juzCount,
    String? reviewPlan,
    double dailyTargetPages,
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
    bool canAwardPoints,
    int? familyId,
    int? halaqaId,
    HalaqaSummary? halaqa,
    FamilySummary? family,
  });

  @override
  $HalaqaSummaryCopyWith<$Res>? get halaqa;
  @override
  $FamilySummaryCopyWith<$Res>? get family;
}

/// @nodoc
class __$$StudentModelImplCopyWithImpl<$Res>
    extends _$StudentModelCopyWithImpl<$Res, _$StudentModelImpl>
    implements _$$StudentModelImplCopyWith<$Res> {
  __$$StudentModelImplCopyWithImpl(
    _$StudentModelImpl _value,
    $Res Function(_$StudentModelImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? displayId = freezed,
    Object? name = null,
    Object? username = null,
    Object? hifzProgress = freezed,
    Object? currentHifzSurahId = freezed,
    Object? juzCount = null,
    Object? reviewPlan = freezed,
    Object? dailyTargetPages = null,
    Object? nationalId = freezed,
    Object? phone = freezed,
    Object? parentPhone = freezed,
    Object? parentPhone2 = freezed,
    Object? nationality = freezed,
    Object? studentNotes = freezed,
    Object? feeStatusSummer = freezed,
    Object? feeStatusTerm1 = freezed,
    Object? feeStatusTerm2 = freezed,
    Object? joinDate = freezed,
    Object? canAwardPoints = null,
    Object? familyId = freezed,
    Object? halaqaId = freezed,
    Object? halaqa = freezed,
    Object? family = freezed,
  }) {
    return _then(
      _$StudentModelImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        displayId: freezed == displayId
            ? _value.displayId
            : displayId // ignore: cast_nullable_to_non_nullable
                  as int?,
        name: null == name
            ? _value.name
            : name // ignore: cast_nullable_to_non_nullable
                  as String,
        username: null == username
            ? _value.username
            : username // ignore: cast_nullable_to_non_nullable
                  as String,
        hifzProgress: freezed == hifzProgress
            ? _value.hifzProgress
            : hifzProgress // ignore: cast_nullable_to_non_nullable
                  as String?,
        currentHifzSurahId: freezed == currentHifzSurahId
            ? _value.currentHifzSurahId
            : currentHifzSurahId // ignore: cast_nullable_to_non_nullable
                  as int?,
        juzCount: null == juzCount
            ? _value.juzCount
            : juzCount // ignore: cast_nullable_to_non_nullable
                  as double,
        reviewPlan: freezed == reviewPlan
            ? _value.reviewPlan
            : reviewPlan // ignore: cast_nullable_to_non_nullable
                  as String?,
        dailyTargetPages: null == dailyTargetPages
            ? _value.dailyTargetPages
            : dailyTargetPages // ignore: cast_nullable_to_non_nullable
                  as double,
        nationalId: freezed == nationalId
            ? _value.nationalId
            : nationalId // ignore: cast_nullable_to_non_nullable
                  as String?,
        phone: freezed == phone
            ? _value.phone
            : phone // ignore: cast_nullable_to_non_nullable
                  as String?,
        parentPhone: freezed == parentPhone
            ? _value.parentPhone
            : parentPhone // ignore: cast_nullable_to_non_nullable
                  as String?,
        parentPhone2: freezed == parentPhone2
            ? _value.parentPhone2
            : parentPhone2 // ignore: cast_nullable_to_non_nullable
                  as String?,
        nationality: freezed == nationality
            ? _value.nationality
            : nationality // ignore: cast_nullable_to_non_nullable
                  as String?,
        studentNotes: freezed == studentNotes
            ? _value.studentNotes
            : studentNotes // ignore: cast_nullable_to_non_nullable
                  as String?,
        feeStatusSummer: freezed == feeStatusSummer
            ? _value.feeStatusSummer
            : feeStatusSummer // ignore: cast_nullable_to_non_nullable
                  as String?,
        feeStatusTerm1: freezed == feeStatusTerm1
            ? _value.feeStatusTerm1
            : feeStatusTerm1 // ignore: cast_nullable_to_non_nullable
                  as String?,
        feeStatusTerm2: freezed == feeStatusTerm2
            ? _value.feeStatusTerm2
            : feeStatusTerm2 // ignore: cast_nullable_to_non_nullable
                  as String?,
        joinDate: freezed == joinDate
            ? _value.joinDate
            : joinDate // ignore: cast_nullable_to_non_nullable
                  as String?,
        canAwardPoints: null == canAwardPoints
            ? _value.canAwardPoints
            : canAwardPoints // ignore: cast_nullable_to_non_nullable
                  as bool,
        familyId: freezed == familyId
            ? _value.familyId
            : familyId // ignore: cast_nullable_to_non_nullable
                  as int?,
        halaqaId: freezed == halaqaId
            ? _value.halaqaId
            : halaqaId // ignore: cast_nullable_to_non_nullable
                  as int?,
        halaqa: freezed == halaqa
            ? _value.halaqa
            : halaqa // ignore: cast_nullable_to_non_nullable
                  as HalaqaSummary?,
        family: freezed == family
            ? _value.family
            : family // ignore: cast_nullable_to_non_nullable
                  as FamilySummary?,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$StudentModelImpl implements _StudentModel {
  const _$StudentModelImpl({
    required this.id,
    this.displayId,
    required this.name,
    required this.username,
    this.hifzProgress,
    this.currentHifzSurahId,
    this.juzCount = 0.0,
    this.reviewPlan,
    this.dailyTargetPages = 1.0,
    this.nationalId,
    this.phone,
    this.parentPhone,
    this.parentPhone2,
    this.nationality,
    this.studentNotes,
    this.feeStatusSummer,
    this.feeStatusTerm1,
    this.feeStatusTerm2,
    this.joinDate,
    this.canAwardPoints = false,
    this.familyId,
    this.halaqaId,
    this.halaqa,
    this.family,
  });

  factory _$StudentModelImpl.fromJson(Map<String, dynamic> json) =>
      _$$StudentModelImplFromJson(json);

  @override
  final int id;
  @override
  final int? displayId;
  @override
  final String name;
  @override
  final String username;
  @override
  final String? hifzProgress;
  @override
  final int? currentHifzSurahId;
  @override
  @JsonKey()
  final double juzCount;
  @override
  final String? reviewPlan;
  @override
  @JsonKey()
  final double dailyTargetPages;
  @override
  final String? nationalId;
  @override
  final String? phone;
  @override
  final String? parentPhone;
  @override
  final String? parentPhone2;
  @override
  final String? nationality;
  @override
  final String? studentNotes;
  @override
  final String? feeStatusSummer;
  @override
  final String? feeStatusTerm1;
  @override
  final String? feeStatusTerm2;
  @override
  final String? joinDate;
  @override
  @JsonKey()
  final bool canAwardPoints;
  @override
  final int? familyId;
  @override
  final int? halaqaId;
  @override
  final HalaqaSummary? halaqa;
  @override
  final FamilySummary? family;

  @override
  String toString() {
    return 'StudentModel(id: $id, displayId: $displayId, name: $name, username: $username, hifzProgress: $hifzProgress, currentHifzSurahId: $currentHifzSurahId, juzCount: $juzCount, reviewPlan: $reviewPlan, dailyTargetPages: $dailyTargetPages, nationalId: $nationalId, phone: $phone, parentPhone: $parentPhone, parentPhone2: $parentPhone2, nationality: $nationality, studentNotes: $studentNotes, feeStatusSummer: $feeStatusSummer, feeStatusTerm1: $feeStatusTerm1, feeStatusTerm2: $feeStatusTerm2, joinDate: $joinDate, canAwardPoints: $canAwardPoints, familyId: $familyId, halaqaId: $halaqaId, halaqa: $halaqa, family: $family)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$StudentModelImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.displayId, displayId) ||
                other.displayId == displayId) &&
            (identical(other.name, name) || other.name == name) &&
            (identical(other.username, username) ||
                other.username == username) &&
            (identical(other.hifzProgress, hifzProgress) ||
                other.hifzProgress == hifzProgress) &&
            (identical(other.currentHifzSurahId, currentHifzSurahId) ||
                other.currentHifzSurahId == currentHifzSurahId) &&
            (identical(other.juzCount, juzCount) ||
                other.juzCount == juzCount) &&
            (identical(other.reviewPlan, reviewPlan) ||
                other.reviewPlan == reviewPlan) &&
            (identical(other.dailyTargetPages, dailyTargetPages) ||
                other.dailyTargetPages == dailyTargetPages) &&
            (identical(other.nationalId, nationalId) ||
                other.nationalId == nationalId) &&
            (identical(other.phone, phone) || other.phone == phone) &&
            (identical(other.parentPhone, parentPhone) ||
                other.parentPhone == parentPhone) &&
            (identical(other.parentPhone2, parentPhone2) ||
                other.parentPhone2 == parentPhone2) &&
            (identical(other.nationality, nationality) ||
                other.nationality == nationality) &&
            (identical(other.studentNotes, studentNotes) ||
                other.studentNotes == studentNotes) &&
            (identical(other.feeStatusSummer, feeStatusSummer) ||
                other.feeStatusSummer == feeStatusSummer) &&
            (identical(other.feeStatusTerm1, feeStatusTerm1) ||
                other.feeStatusTerm1 == feeStatusTerm1) &&
            (identical(other.feeStatusTerm2, feeStatusTerm2) ||
                other.feeStatusTerm2 == feeStatusTerm2) &&
            (identical(other.joinDate, joinDate) ||
                other.joinDate == joinDate) &&
            (identical(other.canAwardPoints, canAwardPoints) ||
                other.canAwardPoints == canAwardPoints) &&
            (identical(other.familyId, familyId) ||
                other.familyId == familyId) &&
            (identical(other.halaqaId, halaqaId) ||
                other.halaqaId == halaqaId) &&
            (identical(other.halaqa, halaqa) || other.halaqa == halaqa) &&
            (identical(other.family, family) || other.family == family));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hashAll([
    runtimeType,
    id,
    displayId,
    name,
    username,
    hifzProgress,
    currentHifzSurahId,
    juzCount,
    reviewPlan,
    dailyTargetPages,
    nationalId,
    phone,
    parentPhone,
    parentPhone2,
    nationality,
    studentNotes,
    feeStatusSummer,
    feeStatusTerm1,
    feeStatusTerm2,
    joinDate,
    canAwardPoints,
    familyId,
    halaqaId,
    halaqa,
    family,
  ]);

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$StudentModelImplCopyWith<_$StudentModelImpl> get copyWith =>
      __$$StudentModelImplCopyWithImpl<_$StudentModelImpl>(this, _$identity);

  @override
  Map<String, dynamic> toJson() {
    return _$$StudentModelImplToJson(this);
  }
}

abstract class _StudentModel implements StudentModel {
  const factory _StudentModel({
    required final int id,
    final int? displayId,
    required final String name,
    required final String username,
    final String? hifzProgress,
    final int? currentHifzSurahId,
    final double juzCount,
    final String? reviewPlan,
    final double dailyTargetPages,
    final String? nationalId,
    final String? phone,
    final String? parentPhone,
    final String? parentPhone2,
    final String? nationality,
    final String? studentNotes,
    final String? feeStatusSummer,
    final String? feeStatusTerm1,
    final String? feeStatusTerm2,
    final String? joinDate,
    final bool canAwardPoints,
    final int? familyId,
    final int? halaqaId,
    final HalaqaSummary? halaqa,
    final FamilySummary? family,
  }) = _$StudentModelImpl;

  factory _StudentModel.fromJson(Map<String, dynamic> json) =
      _$StudentModelImpl.fromJson;

  @override
  int get id;
  @override
  int? get displayId;
  @override
  String get name;
  @override
  String get username;
  @override
  String? get hifzProgress;
  @override
  int? get currentHifzSurahId;
  @override
  double get juzCount;
  @override
  String? get reviewPlan;
  @override
  double get dailyTargetPages;
  @override
  String? get nationalId;
  @override
  String? get phone;
  @override
  String? get parentPhone;
  @override
  String? get parentPhone2;
  @override
  String? get nationality;
  @override
  String? get studentNotes;
  @override
  String? get feeStatusSummer;
  @override
  String? get feeStatusTerm1;
  @override
  String? get feeStatusTerm2;
  @override
  String? get joinDate;
  @override
  bool get canAwardPoints;
  @override
  int? get familyId;
  @override
  int? get halaqaId;
  @override
  HalaqaSummary? get halaqa;
  @override
  FamilySummary? get family;

  /// Create a copy of StudentModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$StudentModelImplCopyWith<_$StudentModelImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

HalaqaSummary _$HalaqaSummaryFromJson(Map<String, dynamic> json) {
  return _HalaqaSummary.fromJson(json);
}

/// @nodoc
mixin _$HalaqaSummary {
  int get id => throw _privateConstructorUsedError;
  String get name => throw _privateConstructorUsedError;
  String? get logo => throw _privateConstructorUsedError;
  bool get pointsEnabled => throw _privateConstructorUsedError;
  String? get meetingLink => throw _privateConstructorUsedError;
  bool get meetingIsActive => throw _privateConstructorUsedError;
  int? get teacherId => throw _privateConstructorUsedError;

  /// Serializes this HalaqaSummary to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of HalaqaSummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $HalaqaSummaryCopyWith<HalaqaSummary> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $HalaqaSummaryCopyWith<$Res> {
  factory $HalaqaSummaryCopyWith(
    HalaqaSummary value,
    $Res Function(HalaqaSummary) then,
  ) = _$HalaqaSummaryCopyWithImpl<$Res, HalaqaSummary>;
  @useResult
  $Res call({
    int id,
    String name,
    String? logo,
    bool pointsEnabled,
    String? meetingLink,
    bool meetingIsActive,
    int? teacherId,
  });
}

/// @nodoc
class _$HalaqaSummaryCopyWithImpl<$Res, $Val extends HalaqaSummary>
    implements $HalaqaSummaryCopyWith<$Res> {
  _$HalaqaSummaryCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of HalaqaSummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? name = null,
    Object? logo = freezed,
    Object? pointsEnabled = null,
    Object? meetingLink = freezed,
    Object? meetingIsActive = null,
    Object? teacherId = freezed,
  }) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            name: null == name
                ? _value.name
                : name // ignore: cast_nullable_to_non_nullable
                      as String,
            logo: freezed == logo
                ? _value.logo
                : logo // ignore: cast_nullable_to_non_nullable
                      as String?,
            pointsEnabled: null == pointsEnabled
                ? _value.pointsEnabled
                : pointsEnabled // ignore: cast_nullable_to_non_nullable
                      as bool,
            meetingLink: freezed == meetingLink
                ? _value.meetingLink
                : meetingLink // ignore: cast_nullable_to_non_nullable
                      as String?,
            meetingIsActive: null == meetingIsActive
                ? _value.meetingIsActive
                : meetingIsActive // ignore: cast_nullable_to_non_nullable
                      as bool,
            teacherId: freezed == teacherId
                ? _value.teacherId
                : teacherId // ignore: cast_nullable_to_non_nullable
                      as int?,
          )
          as $Val,
    );
  }
}

/// @nodoc
abstract class _$$HalaqaSummaryImplCopyWith<$Res>
    implements $HalaqaSummaryCopyWith<$Res> {
  factory _$$HalaqaSummaryImplCopyWith(
    _$HalaqaSummaryImpl value,
    $Res Function(_$HalaqaSummaryImpl) then,
  ) = __$$HalaqaSummaryImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({
    int id,
    String name,
    String? logo,
    bool pointsEnabled,
    String? meetingLink,
    bool meetingIsActive,
    int? teacherId,
  });
}

/// @nodoc
class __$$HalaqaSummaryImplCopyWithImpl<$Res>
    extends _$HalaqaSummaryCopyWithImpl<$Res, _$HalaqaSummaryImpl>
    implements _$$HalaqaSummaryImplCopyWith<$Res> {
  __$$HalaqaSummaryImplCopyWithImpl(
    _$HalaqaSummaryImpl _value,
    $Res Function(_$HalaqaSummaryImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of HalaqaSummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? name = null,
    Object? logo = freezed,
    Object? pointsEnabled = null,
    Object? meetingLink = freezed,
    Object? meetingIsActive = null,
    Object? teacherId = freezed,
  }) {
    return _then(
      _$HalaqaSummaryImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        name: null == name
            ? _value.name
            : name // ignore: cast_nullable_to_non_nullable
                  as String,
        logo: freezed == logo
            ? _value.logo
            : logo // ignore: cast_nullable_to_non_nullable
                  as String?,
        pointsEnabled: null == pointsEnabled
            ? _value.pointsEnabled
            : pointsEnabled // ignore: cast_nullable_to_non_nullable
                  as bool,
        meetingLink: freezed == meetingLink
            ? _value.meetingLink
            : meetingLink // ignore: cast_nullable_to_non_nullable
                  as String?,
        meetingIsActive: null == meetingIsActive
            ? _value.meetingIsActive
            : meetingIsActive // ignore: cast_nullable_to_non_nullable
                  as bool,
        teacherId: freezed == teacherId
            ? _value.teacherId
            : teacherId // ignore: cast_nullable_to_non_nullable
                  as int?,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$HalaqaSummaryImpl implements _HalaqaSummary {
  const _$HalaqaSummaryImpl({
    required this.id,
    required this.name,
    this.logo,
    this.pointsEnabled = true,
    this.meetingLink,
    this.meetingIsActive = false,
    this.teacherId,
  });

  factory _$HalaqaSummaryImpl.fromJson(Map<String, dynamic> json) =>
      _$$HalaqaSummaryImplFromJson(json);

  @override
  final int id;
  @override
  final String name;
  @override
  final String? logo;
  @override
  @JsonKey()
  final bool pointsEnabled;
  @override
  final String? meetingLink;
  @override
  @JsonKey()
  final bool meetingIsActive;
  @override
  final int? teacherId;

  @override
  String toString() {
    return 'HalaqaSummary(id: $id, name: $name, logo: $logo, pointsEnabled: $pointsEnabled, meetingLink: $meetingLink, meetingIsActive: $meetingIsActive, teacherId: $teacherId)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$HalaqaSummaryImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.name, name) || other.name == name) &&
            (identical(other.logo, logo) || other.logo == logo) &&
            (identical(other.pointsEnabled, pointsEnabled) ||
                other.pointsEnabled == pointsEnabled) &&
            (identical(other.meetingLink, meetingLink) ||
                other.meetingLink == meetingLink) &&
            (identical(other.meetingIsActive, meetingIsActive) ||
                other.meetingIsActive == meetingIsActive) &&
            (identical(other.teacherId, teacherId) ||
                other.teacherId == teacherId));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hash(
    runtimeType,
    id,
    name,
    logo,
    pointsEnabled,
    meetingLink,
    meetingIsActive,
    teacherId,
  );

  /// Create a copy of HalaqaSummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$HalaqaSummaryImplCopyWith<_$HalaqaSummaryImpl> get copyWith =>
      __$$HalaqaSummaryImplCopyWithImpl<_$HalaqaSummaryImpl>(this, _$identity);

  @override
  Map<String, dynamic> toJson() {
    return _$$HalaqaSummaryImplToJson(this);
  }
}

abstract class _HalaqaSummary implements HalaqaSummary {
  const factory _HalaqaSummary({
    required final int id,
    required final String name,
    final String? logo,
    final bool pointsEnabled,
    final String? meetingLink,
    final bool meetingIsActive,
    final int? teacherId,
  }) = _$HalaqaSummaryImpl;

  factory _HalaqaSummary.fromJson(Map<String, dynamic> json) =
      _$HalaqaSummaryImpl.fromJson;

  @override
  int get id;
  @override
  String get name;
  @override
  String? get logo;
  @override
  bool get pointsEnabled;
  @override
  String? get meetingLink;
  @override
  bool get meetingIsActive;
  @override
  int? get teacherId;

  /// Create a copy of HalaqaSummary
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$HalaqaSummaryImplCopyWith<_$HalaqaSummaryImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

FamilySummary _$FamilySummaryFromJson(Map<String, dynamic> json) {
  return _FamilySummary.fromJson(json);
}

/// @nodoc
mixin _$FamilySummary {
  int get id => throw _privateConstructorUsedError;
  String get name => throw _privateConstructorUsedError;

  /// Serializes this FamilySummary to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of FamilySummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $FamilySummaryCopyWith<FamilySummary> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $FamilySummaryCopyWith<$Res> {
  factory $FamilySummaryCopyWith(
    FamilySummary value,
    $Res Function(FamilySummary) then,
  ) = _$FamilySummaryCopyWithImpl<$Res, FamilySummary>;
  @useResult
  $Res call({int id, String name});
}

/// @nodoc
class _$FamilySummaryCopyWithImpl<$Res, $Val extends FamilySummary>
    implements $FamilySummaryCopyWith<$Res> {
  _$FamilySummaryCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of FamilySummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({Object? id = null, Object? name = null}) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            name: null == name
                ? _value.name
                : name // ignore: cast_nullable_to_non_nullable
                      as String,
          )
          as $Val,
    );
  }
}

/// @nodoc
abstract class _$$FamilySummaryImplCopyWith<$Res>
    implements $FamilySummaryCopyWith<$Res> {
  factory _$$FamilySummaryImplCopyWith(
    _$FamilySummaryImpl value,
    $Res Function(_$FamilySummaryImpl) then,
  ) = __$$FamilySummaryImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({int id, String name});
}

/// @nodoc
class __$$FamilySummaryImplCopyWithImpl<$Res>
    extends _$FamilySummaryCopyWithImpl<$Res, _$FamilySummaryImpl>
    implements _$$FamilySummaryImplCopyWith<$Res> {
  __$$FamilySummaryImplCopyWithImpl(
    _$FamilySummaryImpl _value,
    $Res Function(_$FamilySummaryImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of FamilySummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({Object? id = null, Object? name = null}) {
    return _then(
      _$FamilySummaryImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        name: null == name
            ? _value.name
            : name // ignore: cast_nullable_to_non_nullable
                  as String,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$FamilySummaryImpl implements _FamilySummary {
  const _$FamilySummaryImpl({required this.id, required this.name});

  factory _$FamilySummaryImpl.fromJson(Map<String, dynamic> json) =>
      _$$FamilySummaryImplFromJson(json);

  @override
  final int id;
  @override
  final String name;

  @override
  String toString() {
    return 'FamilySummary(id: $id, name: $name)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$FamilySummaryImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.name, name) || other.name == name));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hash(runtimeType, id, name);

  /// Create a copy of FamilySummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$FamilySummaryImplCopyWith<_$FamilySummaryImpl> get copyWith =>
      __$$FamilySummaryImplCopyWithImpl<_$FamilySummaryImpl>(this, _$identity);

  @override
  Map<String, dynamic> toJson() {
    return _$$FamilySummaryImplToJson(this);
  }
}

abstract class _FamilySummary implements FamilySummary {
  const factory _FamilySummary({
    required final int id,
    required final String name,
  }) = _$FamilySummaryImpl;

  factory _FamilySummary.fromJson(Map<String, dynamic> json) =
      _$FamilySummaryImpl.fromJson;

  @override
  int get id;
  @override
  String get name;

  /// Create a copy of FamilySummary
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$FamilySummaryImplCopyWith<_$FamilySummaryImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

SessionModel _$SessionModelFromJson(Map<String, dynamic> json) {
  return _SessionModel.fromJson(json);
}

/// @nodoc
mixin _$SessionModel {
  int get id => throw _privateConstructorUsedError;
  int get studentId => throw _privateConstructorUsedError;
  String get date => throw _privateConstructorUsedError;
  String? get hifzSurah => throw _privateConstructorUsedError;
  int? get hifzFromPage => throw _privateConstructorUsedError;
  int? get hifzToPage => throw _privateConstructorUsedError;
  int? get hifzFromAyah => throw _privateConstructorUsedError;
  int? get hifzToAyah => throw _privateConstructorUsedError;
  String? get murajaahFromSurah => throw _privateConstructorUsedError;
  int? get murajaahFromAyah => throw _privateConstructorUsedError;
  String? get murajaahToSurah => throw _privateConstructorUsedError;
  int? get murajaahToAyah => throw _privateConstructorUsedError;
  double? get pagesCount => throw _privateConstructorUsedError;
  String? get resultString => throw _privateConstructorUsedError;
  String? get notes => throw _privateConstructorUsedError;
  int get errorsCount => throw _privateConstructorUsedError;
  int get alertsCount => throw _privateConstructorUsedError;
  double get cleanPagesCount => throw _privateConstructorUsedError;
  bool get isGoalAchieved => throw _privateConstructorUsedError;
  int? get quranicEventId => throw _privateConstructorUsedError;
  int get hifzAlerts => throw _privateConstructorUsedError;
  int get hifzErrors => throw _privateConstructorUsedError;
  double get hifzCleanPages => throw _privateConstructorUsedError;
  int? get minorMurajaahFromAyah => throw _privateConstructorUsedError;
  String? get minorMurajaahFromSurah => throw _privateConstructorUsedError;
  int? get minorMurajaahToAyah => throw _privateConstructorUsedError;
  String? get minorMurajaahToSurah => throw _privateConstructorUsedError;
  int get minorAlertsCount => throw _privateConstructorUsedError;
  double get minorCleanPagesCount => throw _privateConstructorUsedError;
  int get minorErrorsCount => throw _privateConstructorUsedError;
  String? get hifzToSurah => throw _privateConstructorUsedError;
  bool get isFinishedSurah => throw _privateConstructorUsedError;
  bool get isExtraToday => throw _privateConstructorUsedError;
  TeacherSummary? get teacher => throw _privateConstructorUsedError;

  /// Serializes this SessionModel to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $SessionModelCopyWith<SessionModel> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $SessionModelCopyWith<$Res> {
  factory $SessionModelCopyWith(
    SessionModel value,
    $Res Function(SessionModel) then,
  ) = _$SessionModelCopyWithImpl<$Res, SessionModel>;
  @useResult
  $Res call({
    int id,
    int studentId,
    String date,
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
    int errorsCount,
    int alertsCount,
    double cleanPagesCount,
    bool isGoalAchieved,
    int? quranicEventId,
    int hifzAlerts,
    int hifzErrors,
    double hifzCleanPages,
    int? minorMurajaahFromAyah,
    String? minorMurajaahFromSurah,
    int? minorMurajaahToAyah,
    String? minorMurajaahToSurah,
    int minorAlertsCount,
    double minorCleanPagesCount,
    int minorErrorsCount,
    String? hifzToSurah,
    bool isFinishedSurah,
    bool isExtraToday,
    TeacherSummary? teacher,
  });

  $TeacherSummaryCopyWith<$Res>? get teacher;
}

/// @nodoc
class _$SessionModelCopyWithImpl<$Res, $Val extends SessionModel>
    implements $SessionModelCopyWith<$Res> {
  _$SessionModelCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? date = null,
    Object? hifzSurah = freezed,
    Object? hifzFromPage = freezed,
    Object? hifzToPage = freezed,
    Object? hifzFromAyah = freezed,
    Object? hifzToAyah = freezed,
    Object? murajaahFromSurah = freezed,
    Object? murajaahFromAyah = freezed,
    Object? murajaahToSurah = freezed,
    Object? murajaahToAyah = freezed,
    Object? pagesCount = freezed,
    Object? resultString = freezed,
    Object? notes = freezed,
    Object? errorsCount = null,
    Object? alertsCount = null,
    Object? cleanPagesCount = null,
    Object? isGoalAchieved = null,
    Object? quranicEventId = freezed,
    Object? hifzAlerts = null,
    Object? hifzErrors = null,
    Object? hifzCleanPages = null,
    Object? minorMurajaahFromAyah = freezed,
    Object? minorMurajaahFromSurah = freezed,
    Object? minorMurajaahToAyah = freezed,
    Object? minorMurajaahToSurah = freezed,
    Object? minorAlertsCount = null,
    Object? minorCleanPagesCount = null,
    Object? minorErrorsCount = null,
    Object? hifzToSurah = freezed,
    Object? isFinishedSurah = null,
    Object? isExtraToday = null,
    Object? teacher = freezed,
  }) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            studentId: null == studentId
                ? _value.studentId
                : studentId // ignore: cast_nullable_to_non_nullable
                      as int,
            date: null == date
                ? _value.date
                : date // ignore: cast_nullable_to_non_nullable
                      as String,
            hifzSurah: freezed == hifzSurah
                ? _value.hifzSurah
                : hifzSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            hifzFromPage: freezed == hifzFromPage
                ? _value.hifzFromPage
                : hifzFromPage // ignore: cast_nullable_to_non_nullable
                      as int?,
            hifzToPage: freezed == hifzToPage
                ? _value.hifzToPage
                : hifzToPage // ignore: cast_nullable_to_non_nullable
                      as int?,
            hifzFromAyah: freezed == hifzFromAyah
                ? _value.hifzFromAyah
                : hifzFromAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            hifzToAyah: freezed == hifzToAyah
                ? _value.hifzToAyah
                : hifzToAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            murajaahFromSurah: freezed == murajaahFromSurah
                ? _value.murajaahFromSurah
                : murajaahFromSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            murajaahFromAyah: freezed == murajaahFromAyah
                ? _value.murajaahFromAyah
                : murajaahFromAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            murajaahToSurah: freezed == murajaahToSurah
                ? _value.murajaahToSurah
                : murajaahToSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            murajaahToAyah: freezed == murajaahToAyah
                ? _value.murajaahToAyah
                : murajaahToAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            pagesCount: freezed == pagesCount
                ? _value.pagesCount
                : pagesCount // ignore: cast_nullable_to_non_nullable
                      as double?,
            resultString: freezed == resultString
                ? _value.resultString
                : resultString // ignore: cast_nullable_to_non_nullable
                      as String?,
            notes: freezed == notes
                ? _value.notes
                : notes // ignore: cast_nullable_to_non_nullable
                      as String?,
            errorsCount: null == errorsCount
                ? _value.errorsCount
                : errorsCount // ignore: cast_nullable_to_non_nullable
                      as int,
            alertsCount: null == alertsCount
                ? _value.alertsCount
                : alertsCount // ignore: cast_nullable_to_non_nullable
                      as int,
            cleanPagesCount: null == cleanPagesCount
                ? _value.cleanPagesCount
                : cleanPagesCount // ignore: cast_nullable_to_non_nullable
                      as double,
            isGoalAchieved: null == isGoalAchieved
                ? _value.isGoalAchieved
                : isGoalAchieved // ignore: cast_nullable_to_non_nullable
                      as bool,
            quranicEventId: freezed == quranicEventId
                ? _value.quranicEventId
                : quranicEventId // ignore: cast_nullable_to_non_nullable
                      as int?,
            hifzAlerts: null == hifzAlerts
                ? _value.hifzAlerts
                : hifzAlerts // ignore: cast_nullable_to_non_nullable
                      as int,
            hifzErrors: null == hifzErrors
                ? _value.hifzErrors
                : hifzErrors // ignore: cast_nullable_to_non_nullable
                      as int,
            hifzCleanPages: null == hifzCleanPages
                ? _value.hifzCleanPages
                : hifzCleanPages // ignore: cast_nullable_to_non_nullable
                      as double,
            minorMurajaahFromAyah: freezed == minorMurajaahFromAyah
                ? _value.minorMurajaahFromAyah
                : minorMurajaahFromAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            minorMurajaahFromSurah: freezed == minorMurajaahFromSurah
                ? _value.minorMurajaahFromSurah
                : minorMurajaahFromSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            minorMurajaahToAyah: freezed == minorMurajaahToAyah
                ? _value.minorMurajaahToAyah
                : minorMurajaahToAyah // ignore: cast_nullable_to_non_nullable
                      as int?,
            minorMurajaahToSurah: freezed == minorMurajaahToSurah
                ? _value.minorMurajaahToSurah
                : minorMurajaahToSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            minorAlertsCount: null == minorAlertsCount
                ? _value.minorAlertsCount
                : minorAlertsCount // ignore: cast_nullable_to_non_nullable
                      as int,
            minorCleanPagesCount: null == minorCleanPagesCount
                ? _value.minorCleanPagesCount
                : minorCleanPagesCount // ignore: cast_nullable_to_non_nullable
                      as double,
            minorErrorsCount: null == minorErrorsCount
                ? _value.minorErrorsCount
                : minorErrorsCount // ignore: cast_nullable_to_non_nullable
                      as int,
            hifzToSurah: freezed == hifzToSurah
                ? _value.hifzToSurah
                : hifzToSurah // ignore: cast_nullable_to_non_nullable
                      as String?,
            isFinishedSurah: null == isFinishedSurah
                ? _value.isFinishedSurah
                : isFinishedSurah // ignore: cast_nullable_to_non_nullable
                      as bool,
            isExtraToday: null == isExtraToday
                ? _value.isExtraToday
                : isExtraToday // ignore: cast_nullable_to_non_nullable
                      as bool,
            teacher: freezed == teacher
                ? _value.teacher
                : teacher // ignore: cast_nullable_to_non_nullable
                      as TeacherSummary?,
          )
          as $Val,
    );
  }

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @pragma('vm:prefer-inline')
  $TeacherSummaryCopyWith<$Res>? get teacher {
    if (_value.teacher == null) {
      return null;
    }

    return $TeacherSummaryCopyWith<$Res>(_value.teacher!, (value) {
      return _then(_value.copyWith(teacher: value) as $Val);
    });
  }
}

/// @nodoc
abstract class _$$SessionModelImplCopyWith<$Res>
    implements $SessionModelCopyWith<$Res> {
  factory _$$SessionModelImplCopyWith(
    _$SessionModelImpl value,
    $Res Function(_$SessionModelImpl) then,
  ) = __$$SessionModelImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({
    int id,
    int studentId,
    String date,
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
    int errorsCount,
    int alertsCount,
    double cleanPagesCount,
    bool isGoalAchieved,
    int? quranicEventId,
    int hifzAlerts,
    int hifzErrors,
    double hifzCleanPages,
    int? minorMurajaahFromAyah,
    String? minorMurajaahFromSurah,
    int? minorMurajaahToAyah,
    String? minorMurajaahToSurah,
    int minorAlertsCount,
    double minorCleanPagesCount,
    int minorErrorsCount,
    String? hifzToSurah,
    bool isFinishedSurah,
    bool isExtraToday,
    TeacherSummary? teacher,
  });

  @override
  $TeacherSummaryCopyWith<$Res>? get teacher;
}

/// @nodoc
class __$$SessionModelImplCopyWithImpl<$Res>
    extends _$SessionModelCopyWithImpl<$Res, _$SessionModelImpl>
    implements _$$SessionModelImplCopyWith<$Res> {
  __$$SessionModelImplCopyWithImpl(
    _$SessionModelImpl _value,
    $Res Function(_$SessionModelImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? date = null,
    Object? hifzSurah = freezed,
    Object? hifzFromPage = freezed,
    Object? hifzToPage = freezed,
    Object? hifzFromAyah = freezed,
    Object? hifzToAyah = freezed,
    Object? murajaahFromSurah = freezed,
    Object? murajaahFromAyah = freezed,
    Object? murajaahToSurah = freezed,
    Object? murajaahToAyah = freezed,
    Object? pagesCount = freezed,
    Object? resultString = freezed,
    Object? notes = freezed,
    Object? errorsCount = null,
    Object? alertsCount = null,
    Object? cleanPagesCount = null,
    Object? isGoalAchieved = null,
    Object? quranicEventId = freezed,
    Object? hifzAlerts = null,
    Object? hifzErrors = null,
    Object? hifzCleanPages = null,
    Object? minorMurajaahFromAyah = freezed,
    Object? minorMurajaahFromSurah = freezed,
    Object? minorMurajaahToAyah = freezed,
    Object? minorMurajaahToSurah = freezed,
    Object? minorAlertsCount = null,
    Object? minorCleanPagesCount = null,
    Object? minorErrorsCount = null,
    Object? hifzToSurah = freezed,
    Object? isFinishedSurah = null,
    Object? isExtraToday = null,
    Object? teacher = freezed,
  }) {
    return _then(
      _$SessionModelImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        studentId: null == studentId
            ? _value.studentId
            : studentId // ignore: cast_nullable_to_non_nullable
                  as int,
        date: null == date
            ? _value.date
            : date // ignore: cast_nullable_to_non_nullable
                  as String,
        hifzSurah: freezed == hifzSurah
            ? _value.hifzSurah
            : hifzSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        hifzFromPage: freezed == hifzFromPage
            ? _value.hifzFromPage
            : hifzFromPage // ignore: cast_nullable_to_non_nullable
                  as int?,
        hifzToPage: freezed == hifzToPage
            ? _value.hifzToPage
            : hifzToPage // ignore: cast_nullable_to_non_nullable
                  as int?,
        hifzFromAyah: freezed == hifzFromAyah
            ? _value.hifzFromAyah
            : hifzFromAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        hifzToAyah: freezed == hifzToAyah
            ? _value.hifzToAyah
            : hifzToAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        murajaahFromSurah: freezed == murajaahFromSurah
            ? _value.murajaahFromSurah
            : murajaahFromSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        murajaahFromAyah: freezed == murajaahFromAyah
            ? _value.murajaahFromAyah
            : murajaahFromAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        murajaahToSurah: freezed == murajaahToSurah
            ? _value.murajaahToSurah
            : murajaahToSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        murajaahToAyah: freezed == murajaahToAyah
            ? _value.murajaahToAyah
            : murajaahToAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        pagesCount: freezed == pagesCount
            ? _value.pagesCount
            : pagesCount // ignore: cast_nullable_to_non_nullable
                  as double?,
        resultString: freezed == resultString
            ? _value.resultString
            : resultString // ignore: cast_nullable_to_non_nullable
                  as String?,
        notes: freezed == notes
            ? _value.notes
            : notes // ignore: cast_nullable_to_non_nullable
                  as String?,
        errorsCount: null == errorsCount
            ? _value.errorsCount
            : errorsCount // ignore: cast_nullable_to_non_nullable
                  as int,
        alertsCount: null == alertsCount
            ? _value.alertsCount
            : alertsCount // ignore: cast_nullable_to_non_nullable
                  as int,
        cleanPagesCount: null == cleanPagesCount
            ? _value.cleanPagesCount
            : cleanPagesCount // ignore: cast_nullable_to_non_nullable
                  as double,
        isGoalAchieved: null == isGoalAchieved
            ? _value.isGoalAchieved
            : isGoalAchieved // ignore: cast_nullable_to_non_nullable
                  as bool,
        quranicEventId: freezed == quranicEventId
            ? _value.quranicEventId
            : quranicEventId // ignore: cast_nullable_to_non_nullable
                  as int?,
        hifzAlerts: null == hifzAlerts
            ? _value.hifzAlerts
            : hifzAlerts // ignore: cast_nullable_to_non_nullable
                  as int,
        hifzErrors: null == hifzErrors
            ? _value.hifzErrors
            : hifzErrors // ignore: cast_nullable_to_non_nullable
                  as int,
        hifzCleanPages: null == hifzCleanPages
            ? _value.hifzCleanPages
            : hifzCleanPages // ignore: cast_nullable_to_non_nullable
                  as double,
        minorMurajaahFromAyah: freezed == minorMurajaahFromAyah
            ? _value.minorMurajaahFromAyah
            : minorMurajaahFromAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        minorMurajaahFromSurah: freezed == minorMurajaahFromSurah
            ? _value.minorMurajaahFromSurah
            : minorMurajaahFromSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        minorMurajaahToAyah: freezed == minorMurajaahToAyah
            ? _value.minorMurajaahToAyah
            : minorMurajaahToAyah // ignore: cast_nullable_to_non_nullable
                  as int?,
        minorMurajaahToSurah: freezed == minorMurajaahToSurah
            ? _value.minorMurajaahToSurah
            : minorMurajaahToSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        minorAlertsCount: null == minorAlertsCount
            ? _value.minorAlertsCount
            : minorAlertsCount // ignore: cast_nullable_to_non_nullable
                  as int,
        minorCleanPagesCount: null == minorCleanPagesCount
            ? _value.minorCleanPagesCount
            : minorCleanPagesCount // ignore: cast_nullable_to_non_nullable
                  as double,
        minorErrorsCount: null == minorErrorsCount
            ? _value.minorErrorsCount
            : minorErrorsCount // ignore: cast_nullable_to_non_nullable
                  as int,
        hifzToSurah: freezed == hifzToSurah
            ? _value.hifzToSurah
            : hifzToSurah // ignore: cast_nullable_to_non_nullable
                  as String?,
        isFinishedSurah: null == isFinishedSurah
            ? _value.isFinishedSurah
            : isFinishedSurah // ignore: cast_nullable_to_non_nullable
                  as bool,
        isExtraToday: null == isExtraToday
            ? _value.isExtraToday
            : isExtraToday // ignore: cast_nullable_to_non_nullable
                  as bool,
        teacher: freezed == teacher
            ? _value.teacher
            : teacher // ignore: cast_nullable_to_non_nullable
                  as TeacherSummary?,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$SessionModelImpl implements _SessionModel {
  const _$SessionModelImpl({
    required this.id,
    required this.studentId,
    required this.date,
    this.hifzSurah,
    this.hifzFromPage,
    this.hifzToPage,
    this.hifzFromAyah,
    this.hifzToAyah,
    this.murajaahFromSurah,
    this.murajaahFromAyah,
    this.murajaahToSurah,
    this.murajaahToAyah,
    this.pagesCount,
    this.resultString,
    this.notes,
    this.errorsCount = 0,
    this.alertsCount = 0,
    this.cleanPagesCount = 0.0,
    this.isGoalAchieved = false,
    this.quranicEventId,
    this.hifzAlerts = 0,
    this.hifzErrors = 0,
    this.hifzCleanPages = 0.0,
    this.minorMurajaahFromAyah,
    this.minorMurajaahFromSurah,
    this.minorMurajaahToAyah,
    this.minorMurajaahToSurah,
    this.minorAlertsCount = 0,
    this.minorCleanPagesCount = 0.0,
    this.minorErrorsCount = 0,
    this.hifzToSurah,
    this.isFinishedSurah = false,
    this.isExtraToday = false,
    this.teacher,
  });

  factory _$SessionModelImpl.fromJson(Map<String, dynamic> json) =>
      _$$SessionModelImplFromJson(json);

  @override
  final int id;
  @override
  final int studentId;
  @override
  final String date;
  @override
  final String? hifzSurah;
  @override
  final int? hifzFromPage;
  @override
  final int? hifzToPage;
  @override
  final int? hifzFromAyah;
  @override
  final int? hifzToAyah;
  @override
  final String? murajaahFromSurah;
  @override
  final int? murajaahFromAyah;
  @override
  final String? murajaahToSurah;
  @override
  final int? murajaahToAyah;
  @override
  final double? pagesCount;
  @override
  final String? resultString;
  @override
  final String? notes;
  @override
  @JsonKey()
  final int errorsCount;
  @override
  @JsonKey()
  final int alertsCount;
  @override
  @JsonKey()
  final double cleanPagesCount;
  @override
  @JsonKey()
  final bool isGoalAchieved;
  @override
  final int? quranicEventId;
  @override
  @JsonKey()
  final int hifzAlerts;
  @override
  @JsonKey()
  final int hifzErrors;
  @override
  @JsonKey()
  final double hifzCleanPages;
  @override
  final int? minorMurajaahFromAyah;
  @override
  final String? minorMurajaahFromSurah;
  @override
  final int? minorMurajaahToAyah;
  @override
  final String? minorMurajaahToSurah;
  @override
  @JsonKey()
  final int minorAlertsCount;
  @override
  @JsonKey()
  final double minorCleanPagesCount;
  @override
  @JsonKey()
  final int minorErrorsCount;
  @override
  final String? hifzToSurah;
  @override
  @JsonKey()
  final bool isFinishedSurah;
  @override
  @JsonKey()
  final bool isExtraToday;
  @override
  final TeacherSummary? teacher;

  @override
  String toString() {
    return 'SessionModel(id: $id, studentId: $studentId, date: $date, hifzSurah: $hifzSurah, hifzFromPage: $hifzFromPage, hifzToPage: $hifzToPage, hifzFromAyah: $hifzFromAyah, hifzToAyah: $hifzToAyah, murajaahFromSurah: $murajaahFromSurah, murajaahFromAyah: $murajaahFromAyah, murajaahToSurah: $murajaahToSurah, murajaahToAyah: $murajaahToAyah, pagesCount: $pagesCount, resultString: $resultString, notes: $notes, errorsCount: $errorsCount, alertsCount: $alertsCount, cleanPagesCount: $cleanPagesCount, isGoalAchieved: $isGoalAchieved, quranicEventId: $quranicEventId, hifzAlerts: $hifzAlerts, hifzErrors: $hifzErrors, hifzCleanPages: $hifzCleanPages, minorMurajaahFromAyah: $minorMurajaahFromAyah, minorMurajaahFromSurah: $minorMurajaahFromSurah, minorMurajaahToAyah: $minorMurajaahToAyah, minorMurajaahToSurah: $minorMurajaahToSurah, minorAlertsCount: $minorAlertsCount, minorCleanPagesCount: $minorCleanPagesCount, minorErrorsCount: $minorErrorsCount, hifzToSurah: $hifzToSurah, isFinishedSurah: $isFinishedSurah, isExtraToday: $isExtraToday, teacher: $teacher)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$SessionModelImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.studentId, studentId) ||
                other.studentId == studentId) &&
            (identical(other.date, date) || other.date == date) &&
            (identical(other.hifzSurah, hifzSurah) ||
                other.hifzSurah == hifzSurah) &&
            (identical(other.hifzFromPage, hifzFromPage) ||
                other.hifzFromPage == hifzFromPage) &&
            (identical(other.hifzToPage, hifzToPage) ||
                other.hifzToPage == hifzToPage) &&
            (identical(other.hifzFromAyah, hifzFromAyah) ||
                other.hifzFromAyah == hifzFromAyah) &&
            (identical(other.hifzToAyah, hifzToAyah) ||
                other.hifzToAyah == hifzToAyah) &&
            (identical(other.murajaahFromSurah, murajaahFromSurah) ||
                other.murajaahFromSurah == murajaahFromSurah) &&
            (identical(other.murajaahFromAyah, murajaahFromAyah) ||
                other.murajaahFromAyah == murajaahFromAyah) &&
            (identical(other.murajaahToSurah, murajaahToSurah) ||
                other.murajaahToSurah == murajaahToSurah) &&
            (identical(other.murajaahToAyah, murajaahToAyah) ||
                other.murajaahToAyah == murajaahToAyah) &&
            (identical(other.pagesCount, pagesCount) ||
                other.pagesCount == pagesCount) &&
            (identical(other.resultString, resultString) ||
                other.resultString == resultString) &&
            (identical(other.notes, notes) || other.notes == notes) &&
            (identical(other.errorsCount, errorsCount) ||
                other.errorsCount == errorsCount) &&
            (identical(other.alertsCount, alertsCount) ||
                other.alertsCount == alertsCount) &&
            (identical(other.cleanPagesCount, cleanPagesCount) ||
                other.cleanPagesCount == cleanPagesCount) &&
            (identical(other.isGoalAchieved, isGoalAchieved) ||
                other.isGoalAchieved == isGoalAchieved) &&
            (identical(other.quranicEventId, quranicEventId) ||
                other.quranicEventId == quranicEventId) &&
            (identical(other.hifzAlerts, hifzAlerts) ||
                other.hifzAlerts == hifzAlerts) &&
            (identical(other.hifzErrors, hifzErrors) ||
                other.hifzErrors == hifzErrors) &&
            (identical(other.hifzCleanPages, hifzCleanPages) ||
                other.hifzCleanPages == hifzCleanPages) &&
            (identical(other.minorMurajaahFromAyah, minorMurajaahFromAyah) ||
                other.minorMurajaahFromAyah == minorMurajaahFromAyah) &&
            (identical(other.minorMurajaahFromSurah, minorMurajaahFromSurah) ||
                other.minorMurajaahFromSurah == minorMurajaahFromSurah) &&
            (identical(other.minorMurajaahToAyah, minorMurajaahToAyah) ||
                other.minorMurajaahToAyah == minorMurajaahToAyah) &&
            (identical(other.minorMurajaahToSurah, minorMurajaahToSurah) ||
                other.minorMurajaahToSurah == minorMurajaahToSurah) &&
            (identical(other.minorAlertsCount, minorAlertsCount) ||
                other.minorAlertsCount == minorAlertsCount) &&
            (identical(other.minorCleanPagesCount, minorCleanPagesCount) ||
                other.minorCleanPagesCount == minorCleanPagesCount) &&
            (identical(other.minorErrorsCount, minorErrorsCount) ||
                other.minorErrorsCount == minorErrorsCount) &&
            (identical(other.hifzToSurah, hifzToSurah) ||
                other.hifzToSurah == hifzToSurah) &&
            (identical(other.isFinishedSurah, isFinishedSurah) ||
                other.isFinishedSurah == isFinishedSurah) &&
            (identical(other.isExtraToday, isExtraToday) ||
                other.isExtraToday == isExtraToday) &&
            (identical(other.teacher, teacher) || other.teacher == teacher));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hashAll([
    runtimeType,
    id,
    studentId,
    date,
    hifzSurah,
    hifzFromPage,
    hifzToPage,
    hifzFromAyah,
    hifzToAyah,
    murajaahFromSurah,
    murajaahFromAyah,
    murajaahToSurah,
    murajaahToAyah,
    pagesCount,
    resultString,
    notes,
    errorsCount,
    alertsCount,
    cleanPagesCount,
    isGoalAchieved,
    quranicEventId,
    hifzAlerts,
    hifzErrors,
    hifzCleanPages,
    minorMurajaahFromAyah,
    minorMurajaahFromSurah,
    minorMurajaahToAyah,
    minorMurajaahToSurah,
    minorAlertsCount,
    minorCleanPagesCount,
    minorErrorsCount,
    hifzToSurah,
    isFinishedSurah,
    isExtraToday,
    teacher,
  ]);

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$SessionModelImplCopyWith<_$SessionModelImpl> get copyWith =>
      __$$SessionModelImplCopyWithImpl<_$SessionModelImpl>(this, _$identity);

  @override
  Map<String, dynamic> toJson() {
    return _$$SessionModelImplToJson(this);
  }
}

abstract class _SessionModel implements SessionModel {
  const factory _SessionModel({
    required final int id,
    required final int studentId,
    required final String date,
    final String? hifzSurah,
    final int? hifzFromPage,
    final int? hifzToPage,
    final int? hifzFromAyah,
    final int? hifzToAyah,
    final String? murajaahFromSurah,
    final int? murajaahFromAyah,
    final String? murajaahToSurah,
    final int? murajaahToAyah,
    final double? pagesCount,
    final String? resultString,
    final String? notes,
    final int errorsCount,
    final int alertsCount,
    final double cleanPagesCount,
    final bool isGoalAchieved,
    final int? quranicEventId,
    final int hifzAlerts,
    final int hifzErrors,
    final double hifzCleanPages,
    final int? minorMurajaahFromAyah,
    final String? minorMurajaahFromSurah,
    final int? minorMurajaahToAyah,
    final String? minorMurajaahToSurah,
    final int minorAlertsCount,
    final double minorCleanPagesCount,
    final int minorErrorsCount,
    final String? hifzToSurah,
    final bool isFinishedSurah,
    final bool isExtraToday,
    final TeacherSummary? teacher,
  }) = _$SessionModelImpl;

  factory _SessionModel.fromJson(Map<String, dynamic> json) =
      _$SessionModelImpl.fromJson;

  @override
  int get id;
  @override
  int get studentId;
  @override
  String get date;
  @override
  String? get hifzSurah;
  @override
  int? get hifzFromPage;
  @override
  int? get hifzToPage;
  @override
  int? get hifzFromAyah;
  @override
  int? get hifzToAyah;
  @override
  String? get murajaahFromSurah;
  @override
  int? get murajaahFromAyah;
  @override
  String? get murajaahToSurah;
  @override
  int? get murajaahToAyah;
  @override
  double? get pagesCount;
  @override
  String? get resultString;
  @override
  String? get notes;
  @override
  int get errorsCount;
  @override
  int get alertsCount;
  @override
  double get cleanPagesCount;
  @override
  bool get isGoalAchieved;
  @override
  int? get quranicEventId;
  @override
  int get hifzAlerts;
  @override
  int get hifzErrors;
  @override
  double get hifzCleanPages;
  @override
  int? get minorMurajaahFromAyah;
  @override
  String? get minorMurajaahFromSurah;
  @override
  int? get minorMurajaahToAyah;
  @override
  String? get minorMurajaahToSurah;
  @override
  int get minorAlertsCount;
  @override
  double get minorCleanPagesCount;
  @override
  int get minorErrorsCount;
  @override
  String? get hifzToSurah;
  @override
  bool get isFinishedSurah;
  @override
  bool get isExtraToday;
  @override
  TeacherSummary? get teacher;

  /// Create a copy of SessionModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$SessionModelImplCopyWith<_$SessionModelImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

TeacherSummary _$TeacherSummaryFromJson(Map<String, dynamic> json) {
  return _TeacherSummary.fromJson(json);
}

/// @nodoc
mixin _$TeacherSummary {
  String get name => throw _privateConstructorUsedError;

  /// Serializes this TeacherSummary to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of TeacherSummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $TeacherSummaryCopyWith<TeacherSummary> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $TeacherSummaryCopyWith<$Res> {
  factory $TeacherSummaryCopyWith(
    TeacherSummary value,
    $Res Function(TeacherSummary) then,
  ) = _$TeacherSummaryCopyWithImpl<$Res, TeacherSummary>;
  @useResult
  $Res call({String name});
}

/// @nodoc
class _$TeacherSummaryCopyWithImpl<$Res, $Val extends TeacherSummary>
    implements $TeacherSummaryCopyWith<$Res> {
  _$TeacherSummaryCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of TeacherSummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({Object? name = null}) {
    return _then(
      _value.copyWith(
            name: null == name
                ? _value.name
                : name // ignore: cast_nullable_to_non_nullable
                      as String,
          )
          as $Val,
    );
  }
}

/// @nodoc
abstract class _$$TeacherSummaryImplCopyWith<$Res>
    implements $TeacherSummaryCopyWith<$Res> {
  factory _$$TeacherSummaryImplCopyWith(
    _$TeacherSummaryImpl value,
    $Res Function(_$TeacherSummaryImpl) then,
  ) = __$$TeacherSummaryImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({String name});
}

/// @nodoc
class __$$TeacherSummaryImplCopyWithImpl<$Res>
    extends _$TeacherSummaryCopyWithImpl<$Res, _$TeacherSummaryImpl>
    implements _$$TeacherSummaryImplCopyWith<$Res> {
  __$$TeacherSummaryImplCopyWithImpl(
    _$TeacherSummaryImpl _value,
    $Res Function(_$TeacherSummaryImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of TeacherSummary
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({Object? name = null}) {
    return _then(
      _$TeacherSummaryImpl(
        name: null == name
            ? _value.name
            : name // ignore: cast_nullable_to_non_nullable
                  as String,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$TeacherSummaryImpl implements _TeacherSummary {
  const _$TeacherSummaryImpl({required this.name});

  factory _$TeacherSummaryImpl.fromJson(Map<String, dynamic> json) =>
      _$$TeacherSummaryImplFromJson(json);

  @override
  final String name;

  @override
  String toString() {
    return 'TeacherSummary(name: $name)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$TeacherSummaryImpl &&
            (identical(other.name, name) || other.name == name));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hash(runtimeType, name);

  /// Create a copy of TeacherSummary
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$TeacherSummaryImplCopyWith<_$TeacherSummaryImpl> get copyWith =>
      __$$TeacherSummaryImplCopyWithImpl<_$TeacherSummaryImpl>(
        this,
        _$identity,
      );

  @override
  Map<String, dynamic> toJson() {
    return _$$TeacherSummaryImplToJson(this);
  }
}

abstract class _TeacherSummary implements TeacherSummary {
  const factory _TeacherSummary({required final String name}) =
      _$TeacherSummaryImpl;

  factory _TeacherSummary.fromJson(Map<String, dynamic> json) =
      _$TeacherSummaryImpl.fromJson;

  @override
  String get name;

  /// Create a copy of TeacherSummary
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$TeacherSummaryImplCopyWith<_$TeacherSummaryImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

CertificateModel _$CertificateModelFromJson(Map<String, dynamic> json) {
  return _CertificateModel.fromJson(json);
}

/// @nodoc
mixin _$CertificateModel {
  int get id => throw _privateConstructorUsedError;
  int get studentId => throw _privateConstructorUsedError;
  int? get teacherId => throw _privateConstructorUsedError;
  String? get title => throw _privateConstructorUsedError;
  int get branchNumber => throw _privateConstructorUsedError;
  String get examType => throw _privateConstructorUsedError;
  String get examDate => throw _privateConstructorUsedError;
  double get grade => throw _privateConstructorUsedError;
  String get fileUrl => throw _privateConstructorUsedError;
  String? get createdAt => throw _privateConstructorUsedError;
  TeacherSummary? get teacher => throw _privateConstructorUsedError;

  /// Serializes this CertificateModel to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $CertificateModelCopyWith<CertificateModel> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $CertificateModelCopyWith<$Res> {
  factory $CertificateModelCopyWith(
    CertificateModel value,
    $Res Function(CertificateModel) then,
  ) = _$CertificateModelCopyWithImpl<$Res, CertificateModel>;
  @useResult
  $Res call({
    int id,
    int studentId,
    int? teacherId,
    String? title,
    int branchNumber,
    String examType,
    String examDate,
    double grade,
    String fileUrl,
    String? createdAt,
    TeacherSummary? teacher,
  });

  $TeacherSummaryCopyWith<$Res>? get teacher;
}

/// @nodoc
class _$CertificateModelCopyWithImpl<$Res, $Val extends CertificateModel>
    implements $CertificateModelCopyWith<$Res> {
  _$CertificateModelCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? teacherId = freezed,
    Object? title = freezed,
    Object? branchNumber = null,
    Object? examType = null,
    Object? examDate = null,
    Object? grade = null,
    Object? fileUrl = null,
    Object? createdAt = freezed,
    Object? teacher = freezed,
  }) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            studentId: null == studentId
                ? _value.studentId
                : studentId // ignore: cast_nullable_to_non_nullable
                      as int,
            teacherId: freezed == teacherId
                ? _value.teacherId
                : teacherId // ignore: cast_nullable_to_non_nullable
                      as int?,
            title: freezed == title
                ? _value.title
                : title // ignore: cast_nullable_to_non_nullable
                      as String?,
            branchNumber: null == branchNumber
                ? _value.branchNumber
                : branchNumber // ignore: cast_nullable_to_non_nullable
                      as int,
            examType: null == examType
                ? _value.examType
                : examType // ignore: cast_nullable_to_non_nullable
                      as String,
            examDate: null == examDate
                ? _value.examDate
                : examDate // ignore: cast_nullable_to_non_nullable
                      as String,
            grade: null == grade
                ? _value.grade
                : grade // ignore: cast_nullable_to_non_nullable
                      as double,
            fileUrl: null == fileUrl
                ? _value.fileUrl
                : fileUrl // ignore: cast_nullable_to_non_nullable
                      as String,
            createdAt: freezed == createdAt
                ? _value.createdAt
                : createdAt // ignore: cast_nullable_to_non_nullable
                      as String?,
            teacher: freezed == teacher
                ? _value.teacher
                : teacher // ignore: cast_nullable_to_non_nullable
                      as TeacherSummary?,
          )
          as $Val,
    );
  }

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @pragma('vm:prefer-inline')
  $TeacherSummaryCopyWith<$Res>? get teacher {
    if (_value.teacher == null) {
      return null;
    }

    return $TeacherSummaryCopyWith<$Res>(_value.teacher!, (value) {
      return _then(_value.copyWith(teacher: value) as $Val);
    });
  }
}

/// @nodoc
abstract class _$$CertificateModelImplCopyWith<$Res>
    implements $CertificateModelCopyWith<$Res> {
  factory _$$CertificateModelImplCopyWith(
    _$CertificateModelImpl value,
    $Res Function(_$CertificateModelImpl) then,
  ) = __$$CertificateModelImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({
    int id,
    int studentId,
    int? teacherId,
    String? title,
    int branchNumber,
    String examType,
    String examDate,
    double grade,
    String fileUrl,
    String? createdAt,
    TeacherSummary? teacher,
  });

  @override
  $TeacherSummaryCopyWith<$Res>? get teacher;
}

/// @nodoc
class __$$CertificateModelImplCopyWithImpl<$Res>
    extends _$CertificateModelCopyWithImpl<$Res, _$CertificateModelImpl>
    implements _$$CertificateModelImplCopyWith<$Res> {
  __$$CertificateModelImplCopyWithImpl(
    _$CertificateModelImpl _value,
    $Res Function(_$CertificateModelImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? teacherId = freezed,
    Object? title = freezed,
    Object? branchNumber = null,
    Object? examType = null,
    Object? examDate = null,
    Object? grade = null,
    Object? fileUrl = null,
    Object? createdAt = freezed,
    Object? teacher = freezed,
  }) {
    return _then(
      _$CertificateModelImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        studentId: null == studentId
            ? _value.studentId
            : studentId // ignore: cast_nullable_to_non_nullable
                  as int,
        teacherId: freezed == teacherId
            ? _value.teacherId
            : teacherId // ignore: cast_nullable_to_non_nullable
                  as int?,
        title: freezed == title
            ? _value.title
            : title // ignore: cast_nullable_to_non_nullable
                  as String?,
        branchNumber: null == branchNumber
            ? _value.branchNumber
            : branchNumber // ignore: cast_nullable_to_non_nullable
                  as int,
        examType: null == examType
            ? _value.examType
            : examType // ignore: cast_nullable_to_non_nullable
                  as String,
        examDate: null == examDate
            ? _value.examDate
            : examDate // ignore: cast_nullable_to_non_nullable
                  as String,
        grade: null == grade
            ? _value.grade
            : grade // ignore: cast_nullable_to_non_nullable
                  as double,
        fileUrl: null == fileUrl
            ? _value.fileUrl
            : fileUrl // ignore: cast_nullable_to_non_nullable
                  as String,
        createdAt: freezed == createdAt
            ? _value.createdAt
            : createdAt // ignore: cast_nullable_to_non_nullable
                  as String?,
        teacher: freezed == teacher
            ? _value.teacher
            : teacher // ignore: cast_nullable_to_non_nullable
                  as TeacherSummary?,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$CertificateModelImpl implements _CertificateModel {
  const _$CertificateModelImpl({
    required this.id,
    required this.studentId,
    this.teacherId,
    this.title,
    required this.branchNumber,
    this.examType = 'حضوري',
    required this.examDate,
    required this.grade,
    required this.fileUrl,
    this.createdAt,
    this.teacher,
  });

  factory _$CertificateModelImpl.fromJson(Map<String, dynamic> json) =>
      _$$CertificateModelImplFromJson(json);

  @override
  final int id;
  @override
  final int studentId;
  @override
  final int? teacherId;
  @override
  final String? title;
  @override
  final int branchNumber;
  @override
  @JsonKey()
  final String examType;
  @override
  final String examDate;
  @override
  final double grade;
  @override
  final String fileUrl;
  @override
  final String? createdAt;
  @override
  final TeacherSummary? teacher;

  @override
  String toString() {
    return 'CertificateModel(id: $id, studentId: $studentId, teacherId: $teacherId, title: $title, branchNumber: $branchNumber, examType: $examType, examDate: $examDate, grade: $grade, fileUrl: $fileUrl, createdAt: $createdAt, teacher: $teacher)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$CertificateModelImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.studentId, studentId) ||
                other.studentId == studentId) &&
            (identical(other.teacherId, teacherId) ||
                other.teacherId == teacherId) &&
            (identical(other.title, title) || other.title == title) &&
            (identical(other.branchNumber, branchNumber) ||
                other.branchNumber == branchNumber) &&
            (identical(other.examType, examType) ||
                other.examType == examType) &&
            (identical(other.examDate, examDate) ||
                other.examDate == examDate) &&
            (identical(other.grade, grade) || other.grade == grade) &&
            (identical(other.fileUrl, fileUrl) || other.fileUrl == fileUrl) &&
            (identical(other.createdAt, createdAt) ||
                other.createdAt == createdAt) &&
            (identical(other.teacher, teacher) || other.teacher == teacher));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hash(
    runtimeType,
    id,
    studentId,
    teacherId,
    title,
    branchNumber,
    examType,
    examDate,
    grade,
    fileUrl,
    createdAt,
    teacher,
  );

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$CertificateModelImplCopyWith<_$CertificateModelImpl> get copyWith =>
      __$$CertificateModelImplCopyWithImpl<_$CertificateModelImpl>(
        this,
        _$identity,
      );

  @override
  Map<String, dynamic> toJson() {
    return _$$CertificateModelImplToJson(this);
  }
}

abstract class _CertificateModel implements CertificateModel {
  const factory _CertificateModel({
    required final int id,
    required final int studentId,
    final int? teacherId,
    final String? title,
    required final int branchNumber,
    final String examType,
    required final String examDate,
    required final double grade,
    required final String fileUrl,
    final String? createdAt,
    final TeacherSummary? teacher,
  }) = _$CertificateModelImpl;

  factory _CertificateModel.fromJson(Map<String, dynamic> json) =
      _$CertificateModelImpl.fromJson;

  @override
  int get id;
  @override
  int get studentId;
  @override
  int? get teacherId;
  @override
  String? get title;
  @override
  int get branchNumber;
  @override
  String get examType;
  @override
  String get examDate;
  @override
  double get grade;
  @override
  String get fileUrl;
  @override
  String? get createdAt;
  @override
  TeacherSummary? get teacher;

  /// Create a copy of CertificateModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$CertificateModelImplCopyWith<_$CertificateModelImpl> get copyWith =>
      throw _privateConstructorUsedError;
}

PointModel _$PointModelFromJson(Map<String, dynamic> json) {
  return _PointModel.fromJson(json);
}

/// @nodoc
mixin _$PointModel {
  int get id => throw _privateConstructorUsedError;
  int get studentId => throw _privateConstructorUsedError;
  int get amount => throw _privateConstructorUsedError;
  String get reason => throw _privateConstructorUsedError;
  String get category => throw _privateConstructorUsedError;
  String get createdAt => throw _privateConstructorUsedError;

  /// Serializes this PointModel to a JSON map.
  Map<String, dynamic> toJson() => throw _privateConstructorUsedError;

  /// Create a copy of PointModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  $PointModelCopyWith<PointModel> get copyWith =>
      throw _privateConstructorUsedError;
}

/// @nodoc
abstract class $PointModelCopyWith<$Res> {
  factory $PointModelCopyWith(
    PointModel value,
    $Res Function(PointModel) then,
  ) = _$PointModelCopyWithImpl<$Res, PointModel>;
  @useResult
  $Res call({
    int id,
    int studentId,
    int amount,
    String reason,
    String category,
    String createdAt,
  });
}

/// @nodoc
class _$PointModelCopyWithImpl<$Res, $Val extends PointModel>
    implements $PointModelCopyWith<$Res> {
  _$PointModelCopyWithImpl(this._value, this._then);

  // ignore: unused_field
  final $Val _value;
  // ignore: unused_field
  final $Res Function($Val) _then;

  /// Create a copy of PointModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? amount = null,
    Object? reason = null,
    Object? category = null,
    Object? createdAt = null,
  }) {
    return _then(
      _value.copyWith(
            id: null == id
                ? _value.id
                : id // ignore: cast_nullable_to_non_nullable
                      as int,
            studentId: null == studentId
                ? _value.studentId
                : studentId // ignore: cast_nullable_to_non_nullable
                      as int,
            amount: null == amount
                ? _value.amount
                : amount // ignore: cast_nullable_to_non_nullable
                      as int,
            reason: null == reason
                ? _value.reason
                : reason // ignore: cast_nullable_to_non_nullable
                      as String,
            category: null == category
                ? _value.category
                : category // ignore: cast_nullable_to_non_nullable
                      as String,
            createdAt: null == createdAt
                ? _value.createdAt
                : createdAt // ignore: cast_nullable_to_non_nullable
                      as String,
          )
          as $Val,
    );
  }
}

/// @nodoc
abstract class _$$PointModelImplCopyWith<$Res>
    implements $PointModelCopyWith<$Res> {
  factory _$$PointModelImplCopyWith(
    _$PointModelImpl value,
    $Res Function(_$PointModelImpl) then,
  ) = __$$PointModelImplCopyWithImpl<$Res>;
  @override
  @useResult
  $Res call({
    int id,
    int studentId,
    int amount,
    String reason,
    String category,
    String createdAt,
  });
}

/// @nodoc
class __$$PointModelImplCopyWithImpl<$Res>
    extends _$PointModelCopyWithImpl<$Res, _$PointModelImpl>
    implements _$$PointModelImplCopyWith<$Res> {
  __$$PointModelImplCopyWithImpl(
    _$PointModelImpl _value,
    $Res Function(_$PointModelImpl) _then,
  ) : super(_value, _then);

  /// Create a copy of PointModel
  /// with the given fields replaced by the non-null parameter values.
  @pragma('vm:prefer-inline')
  @override
  $Res call({
    Object? id = null,
    Object? studentId = null,
    Object? amount = null,
    Object? reason = null,
    Object? category = null,
    Object? createdAt = null,
  }) {
    return _then(
      _$PointModelImpl(
        id: null == id
            ? _value.id
            : id // ignore: cast_nullable_to_non_nullable
                  as int,
        studentId: null == studentId
            ? _value.studentId
            : studentId // ignore: cast_nullable_to_non_nullable
                  as int,
        amount: null == amount
            ? _value.amount
            : amount // ignore: cast_nullable_to_non_nullable
                  as int,
        reason: null == reason
            ? _value.reason
            : reason // ignore: cast_nullable_to_non_nullable
                  as String,
        category: null == category
            ? _value.category
            : category // ignore: cast_nullable_to_non_nullable
                  as String,
        createdAt: null == createdAt
            ? _value.createdAt
            : createdAt // ignore: cast_nullable_to_non_nullable
                  as String,
      ),
    );
  }
}

/// @nodoc
@JsonSerializable()
class _$PointModelImpl implements _PointModel {
  const _$PointModelImpl({
    required this.id,
    required this.studentId,
    required this.amount,
    required this.reason,
    required this.category,
    required this.createdAt,
  });

  factory _$PointModelImpl.fromJson(Map<String, dynamic> json) =>
      _$$PointModelImplFromJson(json);

  @override
  final int id;
  @override
  final int studentId;
  @override
  final int amount;
  @override
  final String reason;
  @override
  final String category;
  @override
  final String createdAt;

  @override
  String toString() {
    return 'PointModel(id: $id, studentId: $studentId, amount: $amount, reason: $reason, category: $category, createdAt: $createdAt)';
  }

  @override
  bool operator ==(Object other) {
    return identical(this, other) ||
        (other.runtimeType == runtimeType &&
            other is _$PointModelImpl &&
            (identical(other.id, id) || other.id == id) &&
            (identical(other.studentId, studentId) ||
                other.studentId == studentId) &&
            (identical(other.amount, amount) || other.amount == amount) &&
            (identical(other.reason, reason) || other.reason == reason) &&
            (identical(other.category, category) ||
                other.category == category) &&
            (identical(other.createdAt, createdAt) ||
                other.createdAt == createdAt));
  }

  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  int get hashCode => Object.hash(
    runtimeType,
    id,
    studentId,
    amount,
    reason,
    category,
    createdAt,
  );

  /// Create a copy of PointModel
  /// with the given fields replaced by the non-null parameter values.
  @JsonKey(includeFromJson: false, includeToJson: false)
  @override
  @pragma('vm:prefer-inline')
  _$$PointModelImplCopyWith<_$PointModelImpl> get copyWith =>
      __$$PointModelImplCopyWithImpl<_$PointModelImpl>(this, _$identity);

  @override
  Map<String, dynamic> toJson() {
    return _$$PointModelImplToJson(this);
  }
}

abstract class _PointModel implements PointModel {
  const factory _PointModel({
    required final int id,
    required final int studentId,
    required final int amount,
    required final String reason,
    required final String category,
    required final String createdAt,
  }) = _$PointModelImpl;

  factory _PointModel.fromJson(Map<String, dynamic> json) =
      _$PointModelImpl.fromJson;

  @override
  int get id;
  @override
  int get studentId;
  @override
  int get amount;
  @override
  String get reason;
  @override
  String get category;
  @override
  String get createdAt;

  /// Create a copy of PointModel
  /// with the given fields replaced by the non-null parameter values.
  @override
  @JsonKey(includeFromJson: false, includeToJson: false)
  _$$PointModelImplCopyWith<_$PointModelImpl> get copyWith =>
      throw _privateConstructorUsedError;
}
