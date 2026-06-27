import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../database/local_storage.dart';

class ApiClient {
  final LocalStorage _storage;
  late final Dio _dio;

  // Default URL targets the host PC from Android Emulator.
  // Use http://localhost:3000 for iOS simulator, or dynamic configurations.
  static final String defaultBaseUrl = 
      !kIsWeb && Platform.isAndroid ? 'http://10.0.2.2:3000/api' : 'http://localhost:3000/api';

  ApiClient(this._storage) {
    _dio = Dio(
      BaseOptions(
        baseUrl: const String.fromEnvironment('API_URL', defaultValue: '') != ''
            ? const String.fromEnvironment('API_URL')
            : defaultBaseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      ),
    );

    // Auth & Error interceptor integration
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.getToken();
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (DioException error, handler) async {
          if (error.response?.statusCode == 401) {
            // Clear expired auth session in database
            await _storage.clearAuth();
            // Pass along standard error
          }
          return handler.next(error);
        },
      ),
    );
  }

  Dio get dio => _dio;

  // --- REST HTTP Helpers ---
  Future<Response> get(String path, {Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.get(path, queryParameters: queryParameters);
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Response> post(String path, {dynamic data, Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.post(path, data: data, queryParameters: queryParameters);
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Response> put(String path, {dynamic data, Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.put(path, data: data, queryParameters: queryParameters);
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Response> patch(String path, {dynamic data, Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.patch(path, data: data, queryParameters: queryParameters);
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Response> delete(String path, {Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.delete(path, queryParameters: queryParameters);
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  // --- Standardized Error Parsing ---
  Exception _handleError(DioException e) {
    if (e.type == DioExceptionType.connectionTimeout || e.type == DioExceptionType.receiveTimeout) {
      return const ApiException('انتهت مهلة الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت.');
    }
    
    if (e.response != null) {
      final errorData = e.response?.data;
      if (errorData is Map && errorData.containsKey('error')) {
        return ApiException(errorData['error'].toString());
      }
      return ApiException('فشل الاتصال بالخادم: رمز الخطأ ${e.response?.statusCode}');
    }

    return const ApiException('حدث خطأ غير متوقع أثناء الاتصال بالخادم.');
  }
}

class ApiException implements Exception {
  final String message;
  const ApiException(this.message);

  @override
  String toString() => message;
}
