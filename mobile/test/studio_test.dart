import 'package:flutter_test/flutter_test.dart';
import 'package:holy_word/main.dart' as app;
import 'package:holy_word/render.dart';

void main() {
  test('cuts captions to the clip, preserves Telugu and caps hook', () {
    final ass = subtitles(
      {
        'startTime': 5,
        'endTime': 10,
        'style': 'telugu_display',
        'hookText': 'Hope',
        'watermarkLogo': true,
      },
      [
        {'start': 0, 'end': 2, 'text': 'outside'},
        {'start': 5.25, 'end': 11, 'text': 'నమ్మకం'},
      ],
    );
    expect(ass, contains('0:00:00.25,0:00:05.00,Main'));
    expect(ass, contains('0:00:03.00,Hook'));
    expect(ass, contains('నమ్మకం'));
    expect(ass, isNot(contains('outside')));
  });
  test('assigns explicit fonts to multilingual caption runs', () {
    for (final entry in {
      'देव': 'Noto Sans Devanagari',
      'தெய்வம்': 'Noto Sans Tamil',
      'దేవుడు': 'Ramabhadra',
      'ദൈവം': 'Noto Sans Malayalam',
    }.entries) {
      expect(
        captionText('Faith ${entry.key}', 'Montserrat'),
        'Faith {\\fn${entry.value}}${entry.key}{\\fnMontserrat}',
      );
    }
  });
  testWidgets('studio opens to ministry setup', (tester) async {
    app.main();
    await tester.pumpAndSettle();
    expect(find.text('Gospel Shorts Studio'), findsOneWidget);
    expect(find.text('Ministry profile'), findsOneWidget);
  });
}
