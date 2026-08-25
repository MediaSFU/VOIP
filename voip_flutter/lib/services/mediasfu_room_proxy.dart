import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:mediasfu_sdk/mediasfu_sdk.dart';

final clientPlaceholderCredentials = Credentials(
  apiUserName: 'client00',
  apiKey: '0000000000000000000000000000000000000000000000000000000000000000',
);

const _apiBase = String.fromEnvironment(
  'VOIP_API_URL',
  defaultValue: 'http://10.0.2.2:3002',
);

Uri roomProxyUri(String route, {String apiBase = _apiBase}) {
  final normalizedBase = apiBase.endsWith('/')
      ? apiBase.substring(0, apiBase.length - 1)
      : apiBase;
  return Uri.parse('$normalizedBase/api/rooms/$route');
}

Future<CreateJoinRoomResult> proxyRoomViaBackend(
  String route,
  Map<String, dynamic> payload, {
  http.Client? client,
  String apiBase = _apiBase,
  Duration timeout = const Duration(seconds: 20),
}) async {
  final requestClient = client ?? http.Client();
  final ownsClient = client == null;
  try {
    final response = await requestClient
        .post(
          roomProxyUri(route, apiBase: apiBase),
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode(payload),
        )
        .timeout(timeout);
    Map<String, dynamic>? decoded;
    try {
      final value = jsonDecode(response.body.isEmpty ? '{}' : response.body);
      if (value is Map) decoded = Map<String, dynamic>.from(value);
    } on FormatException {
      final contentType = response.headers['content-type']?.toLowerCase() ?? '';
      final body = response.body.trimLeft().toLowerCase();
      final isHtml = contentType.contains('text/html') ||
          body.startsWith('<!doctype html') ||
          body.startsWith('<html');
      return CreateJoinRoomResult(
        data: CreateJoinRoomError(
          error: isHtml
              ? 'The VOIP backend returned HTML instead of JSON. Check VOIP_API_URL.'
              : 'The VOIP backend returned an invalid response.',
        ),
        success: false,
      );
    }
    if (decoded == null) {
      return CreateJoinRoomResult(
        data: CreateJoinRoomError(
          error: 'The VOIP backend returned an invalid response.',
        ),
        success: false,
      );
    }
    final data = (decoded['data'] as Map?)?.cast<String, dynamic>() ??
        const <String, dynamic>{};
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        decoded['success'] != true) {
      return CreateJoinRoomResult(
        data: CreateJoinRoomError(
          error: decoded['error'] is String &&
                  (decoded['error'] as String).trim().isNotEmpty
              ? (decoded['error'] as String).trim()
              : 'Room request failed (${response.statusCode}).',
        ),
        success: false,
      );
    }
    return CreateJoinRoomResult(
      data: CreateJoinRoomResponse.fromJson(data),
      success: true,
    );
  } on TimeoutException {
    return CreateJoinRoomResult(
      data: CreateJoinRoomError(
        error:
            'The VOIP backend timed out. Check your connection and try again.',
      ),
      success: false,
    );
  } on http.ClientException {
    return CreateJoinRoomResult(
      data: CreateJoinRoomError(
        error: 'Unable to connect to the VOIP backend. '
            'Check that it is running and reachable.',
      ),
      success: false,
    );
  } finally {
    if (ownsClient) requestClient.close();
  }
}

Future<CreateJoinRoomResult> _proxyRoom(
  String route,
  Map<String, dynamic> payload,
) =>
    proxyRoomViaBackend(route, payload);

Future<CreateJoinRoomResult> createRoomViaProxy(
        CreateMediaSFUOptions options) =>
    _proxyRoom('create', options.payload.toMap());

Future<CreateJoinRoomResult> joinRoomViaProxy(JoinMediaSFUOptions options) =>
    _proxyRoom('join', options.payload.toMap());
