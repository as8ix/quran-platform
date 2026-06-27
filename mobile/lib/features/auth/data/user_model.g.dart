// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_$UserModelImpl _$$UserModelImplFromJson(Map<String, dynamic> json) =>
    _$UserModelImpl(
      id: (json['id'] as num).toInt(),
      displayId: (json['displayId'] as num?)?.toInt(),
      name: json['name'] as String,
      username: json['username'] as String,
      role: json['role'] as String,
      halaqaId: (json['halaqaId'] as num?)?.toInt(),
      mosqueId: (json['mosqueId'] as num?)?.toInt(),
      token: json['token'] as String?,
    );

Map<String, dynamic> _$$UserModelImplToJson(_$UserModelImpl instance) =>
    <String, dynamic>{
      'id': instance.id,
      'displayId': instance.displayId,
      'name': instance.name,
      'username': instance.username,
      'role': instance.role,
      'halaqaId': instance.halaqaId,
      'mosqueId': instance.mosqueId,
      'token': instance.token,
    };
