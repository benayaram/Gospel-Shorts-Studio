import 'dart:io';
import 'dart:math';
import 'package:ffmpeg_kit_flutter_new/ffmpeg_kit.dart';
import 'package:ffmpeg_kit_flutter_new/return_code.dart';
import 'package:path_provider/path_provider.dart';
import 'api.dart';

const lengths = {
  '10–20 seconds': 'short',
  '20–45 seconds': 'standard',
  '45–90 seconds': 'extended',
};
const weights = {
  'hook': 25,
  'standalone': 20,
  'payoff': 20,
  'energy': 15,
  'specifics': 10,
  'ending': 10,
};

num snap(List words, String key, num target) {
  final field = key == 'startTime' ? 'start' : 'end';
  return words
      .map<num>((w) => w[field] as num)
      .reduce((a, b) => (a - target).abs() <= (b - target).abs() ? a : b);
}

bool overlaps(List<Data> clips) {
  final sorted = [...clips]
    ..sort((a, b) => (a['startTime'] as num).compareTo(b['startTime']));
  for (int i = 1; i < sorted.length; i++) {
    if (sorted[i]['startTime'] < sorted[i - 1]['endTime']) return true;
  }
  return false;
}

String framing(List words, Data clip) {
  final frames = <int>[];
  final num start = clip['startTime'];
  num previous = start;
  for (int i = 1; i < words.length; i++) {
    final num t = words[i]['start'];
    if (t >= clip['endTime'] - 3) break;
    final prior = words[i - 1];
    if (t - previous >= 12 &&
        (RegExp(r'[.!?।]["”’]?$').hasMatch(prior['text']) ||
            t - prior['end'] > .8)) {
      frames.add(((t - start) * 30).ceil());
      previous = t;
    }
  }
  final cuts = frames.map((n) => 'gte(on,$n)').join('+');
  final scale = frames.isEmpty ? '1.045' : '1+0.055*mod($cuts,2)';
  return "zoompan=z='$scale':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=720x1280:fps=30";
}

List<double> readLevels(String log) =>
    RegExp(r'RMS_level=(\S+)').allMatches(log).map((m) {
      final value = double.tryParse(m[1]!) ?? -120.0;
      return value.isFinite ? value.clamp(-120, 12).toDouble() : -120.0;
    }).toList();

class SoundScan {
  final List<double> levels = [];
  final List<Data> words = [];
  String engine = '';
  void append(List rows, int offset, double duration) {
    for (final row in rows) {
      final start = offset + (row['start'] as num);
      final end = min(duration, offset + (row['end'] as num));
      if (start < end)
        words.add({'text': row['text'], 'start': start, 'end': end});
    }
  }
}

// Compute per-second sound levels locally. Only explicit cloud transcription
// writes a temporary 90-second PCM file and sends audio to the speech endpoint.
Future<SoundScan> scanAudio(
  StudioApi api,
  String path,
  double duration,
  String language,
  bool cloud,
  void Function(String) progress,
) async {
  final dir = await (await getTemporaryDirectory()).createTemp('levels');
  final audio = File('${dir.path}/speech.raw');
  final rms = File('${dir.path}/levels.txt');
  final scan = SoundScan();
  try {
    for (int offset = 0; offset < duration; offset += 90) {
      progress(
        cloud
            ? 'Transcribing part ${offset ~/ 90 + 1} of ${(duration / 90).ceil()}'
            : 'Checking audio energy…',
      );
      final session = await FFmpegKit.executeWithArguments([
        '-y',
        if (cloud) ...['-ss', '$offset'],
        '-i',
        path,
        if (cloud) ...['-t', '90'],
        '-vn',
        '-ac',
        '1',
        '-ar',
        '16000',
        '-af',
        'aresample=16000,asetnsamples=n=16000:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=${rms.path}',
        if (cloud) ...['-f', 's16le', audio.path] else ...['-f', 'null', '-'],
      ]);
      if (!ReturnCode.isSuccess(await session.getReturnCode())) {
        if (!cloud) return scan;
        throw Exception(
          'Could not decode audio. Paste timed captions instead.',
        );
      }
      if (await rms.exists()) {
        final levels = readLevels(await rms.readAsString());
        while (scan.levels.length < offset) {
          scan.levels.add(-120);
        }
        scan.levels.addAll(cloud ? levels.take(90) : levels);
        await rms.delete();
      }
      if (!cloud) break;
      final bytes = await audio.readAsBytes();
      await audio.delete();
      if (bytes.isEmpty) continue;
      final result = await api.transcribe(bytes, language);
      scan.engine = result['engine'];
      scan.append(result['words'], offset, duration);
    }
    if (cloud && scan.words.isEmpty)
      throw Exception(
        'No speech detected. Paste captions or check the source.',
      );
    return scan;
  } finally {
    await dir.delete(recursive: true);
  }
}
