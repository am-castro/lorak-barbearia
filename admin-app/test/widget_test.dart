import 'package:flutter_test/flutter_test.dart';
import 'package:lorak_admin/main.dart';

void main() {
  testWidgets('LorakAdminApp renders navigation bar', (WidgetTester tester) async {
    await tester.pumpWidget(const LorakAdminApp());
    expect(find.text('LORAK ADMIN'), findsOneWidget);
  });
}
