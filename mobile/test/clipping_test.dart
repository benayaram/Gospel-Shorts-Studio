import 'package:flutter_test/flutter_test.dart';
import 'package:holy_word/clipping.dart';

void main() {
  test(
    'keeps silence in the volume timeline and offsets later audio chunks',
    () {
      expect(
        readLevels('lavfi.astats.Overall.RMS_level=-inf\nRMS_level=-8.4'),
        [-120, -8.4],
      );
      final scan = SoundScan();
      scan.append(
        [
          {'start': 1.4, 'end': 3.6, 'text': 'Hope'},
        ],
        90,
        93,
      );
      expect(scan.words.single, {'start': 91.4, 'end': 93, 'text': 'Hope'});
    },
  );
  test('trim snap and adjacent clips respect timing', () {
    final words = [
      {'start': 1.2, 'end': 2.1},
      {'start': 2.4, 'end': 3.7},
    ];
    expect(snap(words, 'startTime', 2.2), 2.4);
    expect(snap(words, 'endTime', 2.2), 2.1);
    final first = {'startTime': 0, 'endTime': 12};
    expect(
      overlaps([
        first,
        {'startTime': 12, 'endTime': 30},
      ]),
      false,
    );
    expect(
      overlaps([
        first,
        {'startTime': 10, 'endTime': 22},
      ]),
      true,
    );
  });
  test('punch-in follows a sentence boundary at a clip-relative frame', () {
    final filter = framing(
      [
        {'start': 5, 'end': 18, 'text': 'Hope.'},
        {'start': 18, 'end': 21, 'text': 'Faith'},
      ],
      {'startTime': 5, 'endTime': 32},
    );
    expect(filter, contains('gte(on,390)'));
  });
}
