import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:mediasfu_sdk/mediasfu_sdk.dart';
import 'package:voip_flutter/services/mediasfu_room_proxy.dart';

String errorOf(CreateJoinRoomResult result) =>
    (result.data as CreateJoinRoomError).error;

void main() {
  test('preserves a safe backend JSON error', () async {
    final result = await proxyRoomViaBackend(
      'create',
      const {'userName': 'Host_1'},
      client: MockClient(
        (_) async => http.Response(
          '{"success":false,"error":"Room capacity reached."}',
          409,
        ),
      ),
    );
    expect(result.success, isFalse);
    expect(errorOf(result), 'Room capacity reached.');
  });

  test('replaces an HTML response with backend URL guidance', () async {
    final result = await proxyRoomViaBackend(
      'create',
      const {'userName': 'Host_1'},
      client: MockClient(
        (_) async => http.Response(
          '<!DOCTYPE html><title>Not found</title>',
          404,
          headers: {'content-type': 'text/html'},
        ),
      ),
    );
    expect(result.success, isFalse);
    expect(errorOf(result), contains('VOIP_API_URL'));
    expect(errorOf(result), isNot(contains('FormatException')));
  });

  test('reports an unreachable backend without parser details', () async {
    final result = await proxyRoomViaBackend(
      'create',
      const {'userName': 'Host_1'},
      client: MockClient((request) async {
        throw http.ClientException('Connection refused', request.url);
      }),
    );
    expect(result.success, isFalse);
    expect(errorOf(result), contains('Unable to connect'));
    expect(errorOf(result), isNot(contains('ClientException')));
  });

  test('reports a timeout with recovery guidance', () async {
    final result = await proxyRoomViaBackend(
      'create',
      const {'userName': 'Host_1'},
      client: MockClient((_) => Completer<http.Response>().future),
      timeout: const Duration(milliseconds: 1),
    );
    expect(result.success, isFalse);
    expect(errorOf(result), contains('timed out'));
  });
}
