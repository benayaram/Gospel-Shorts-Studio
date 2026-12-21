import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:holy_word/api.dart';
import 'package:holy_word/clipping.dart';
import 'package:holy_word/main.dart';

const watch = 'https://www.youtube.com/watch?v=O7ezYlMri3w';
const link = 'https://www.youtube.com/live/O7ezYlMri3w?si=sample';

class TestApi extends StudioApi {
  Data? sent;
  @override
  Future<dynamic> request(String route, [Data? body]) async {
    sent = body;
    return {
      'sourceUrl': watch,
      'mode': 'Gemini · YouTube video',
      'timing': 'Estimated excerpt timings',
      'words': [
        {'text': 'Grace.', 'start': 71, 'end': 73},
      ],
      'clips': [
        <String, dynamic>{
          'topic': 'Quiet faith',
          'hookText': 'Grace in silence',
          'whyItWorks': 'A complete thought.',
          'scriptureRef': 'No reference',
          'startTime': 71,
          'endTime': 95,
          'selected': false,
        },
      ],
    };
  }
}

void main() {
  test('limits audio packets to 90 seconds of complete PCM16 samples', () {
    expect(speechSection(Uint8List(2881058)).length, 2880000);
    expect(speechSection(Uint8List(32000)).length, 32000);
    expect(speechSection(Uint8List(3)).length, 2);
  });
  test('timestamp links only open canonical YouTube recordings', () {
    expect(youtubeMoment(watch, 71.8).toString(), '$watch&t=71s');
    expect(youtubeMoment('https://example.org/watch?v=O7ezYlMri3w', 0), isNull);
    expect(youtubeMoment('recording.mp4', 0), isNull);
    expect(youtubeMoment(watch, -1), isNull);
  });
  testWidgets('YouTube link alone opens review with no transcript prompt', (
    tester,
  ) async {
    final api = TestApi();
    tester.view.physicalSize = const Size(480, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(home: Studio(api: api)));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('url')), link);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Find peak moments'));
    await tester.pumpAndSettle();
    expect(api.sent?['url'], link);
    expect(api.sent?['transcript'], '');
    expect(api.sent?.containsKey('words'), false);
    expect(find.text('Peak moments'), findsOneWidget);
    expect(find.text('Open at clip start on YouTube'), findsOneWidget);
    await tester.tap(find.text('Select all'));
    await tester.pumpAndSettle();
    expect(find.text('Edit selected (1)'), findsOneWidget);
  });
}
