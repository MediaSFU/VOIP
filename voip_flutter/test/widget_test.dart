import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:voip_flutter/main.dart';

void main() {
  testWidgets('shows the VOIP application navigation', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const VoipApp());
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('Dashboard'), findsWidgets);
    expect(find.text('Calls'), findsWidgets);
    expect(find.text('History'), findsWidgets);
    expect(find.text('Settings'), findsWidgets);
  });
}
