import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:ffmpeg_kit_flutter_new/ffmpeg_kit.dart';
import 'package:ffmpeg_kit_flutter_new/return_code.dart';
import 'api.dart';
import 'clipping.dart';
import 'package:ffmpeg_kit_flutter_new/ffprobe_kit.dart';

const captionFonts = [
  'Ramabhadra',
  'Noto Sans Devanagari',
  'Noto Sans Tamil',
  'Noto Sans Malayalam',
];

String stamp(num t) {
  final n = (t.clamp(0, 28800) * 100).round();
  String two(int v) => v.toString().padLeft(2, '0');
  return '${n ~/ 360000}:${two(n ~/ 6000 % 60)}:${two(n ~/ 100 % 60)}.${two(n % 100)}';
}

String safe(String s) => s.replaceAll(RegExp(r'[{}\\\r\n]'), ' ');
// Select the installed family per script run because the renderer may have
// no system fallback for the language of the sermon.
final scriptRuns = RegExp(
  r'[\u0900-\u097f][\u0900-\u097f\u200c\u200d]*|[\u0b80-\u0bff][\u0b80-\u0bff\u200c\u200d]*|[\u0c00-\u0c7f][\u0c00-\u0c7f\u200c\u200d]*|[\u0d00-\u0d7f][\u0d00-\u0d7f\u200c\u200d]*',
  unicode: true,
);
String captionText(String text, String base) =>
    safe(text).replaceAllMapped(scriptRuns, (match) {
      final run = match.group(0)!;
      final code = run.codeUnitAt(0);
      final family = code < 0xb80
          ? 'Noto Sans Devanagari'
          : code < 0xc00
          ? 'Noto Sans Tamil'
          : code < 0xd00
          ? 'Ramabhadra'
          : 'Noto Sans Malayalam';
      return base == family ? run : '{\\fn$family}$run{\\fn$base}';
    });

String subtitles(Data c, List words) {
  final num a = c['startTime'], b = c['endTime'];
  final box = c['style'] == 'clean_box';
  final font = c['style'] == 'telugu_display' ? 'Ramabhadra' : 'Montserrat';
  final out = StringBuffer('''[Script Info]
ScriptType: v4.00+
PlayResX: 720
PlayResY: 1280
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Main,$font,58,&H00${box ? 'FFFFFF' : '30C4F4'},&H00FFFFFF,&H40140808,&H80000000,-1,0,0,0,100,100,0,0,${box ? 3 : 1},4,0,2,42,42,265,1
Style: Hook,$font,46,&H00FFFFFF,&H00FFFFFF,&H40140808,&H80000000,-1,0,0,0,100,100,0,0,3,6,0,8,44,44,125,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
''');
  void line(num start, num end, String style, String text) => out.writeln(
    'Dialogue: 0,${stamp(start)},${stamp(end)},$style,,0,0,0,,$text',
  );
  line(
    0,
    (b - a).clamp(0, 3),
    'Hook',
    r'{\fad(150,300)}' + captionText(c['hookText'], font),
  );
  if (c['watermarkLogo'])
    line(0, b - a, 'Main', r'{\an9\pos(680,44)\fs26\c&HFFFFFF&}@holyword');
  for (final w in words) {
    if (w['start'] < b && w['end'] > a)
      line(
        w['start'] - a,
        (w['end'] as num).clamp(a, b) - a,
        'Main',
        r'{\fscx85\fscy85\t(0,90,\fscx100\fscy100)}' +
            captionText(w['text'], font),
      );
  }
  return out.toString();
}

Future<void> render(
  String source,
  Directory dir,
  String stem,
  Data c,
  List words,
) async {
  final fonts = await Directory('${dir.path}/fonts').create();
  for (final name in [
    'Montserrat-Bold',
    'Ramabhadra',
    'notosansdevanagari',
    'notosanstamil',
    'notosansmalayalam',
  ]) {
    final f = File('${fonts.path}/$name.ttf');
    if (!await f.exists())
      await f.writeAsBytes(
        (await rootBundle.load('assets/$name.ttf')).buffer.asUint8List(),
      );
  }
  final ass = await File('$stem.ass').writeAsString(subtitles(c, words));
  final filters = [
    r'crop=trunc(min(iw\,ih*9/16)/2)*2:trunc(min(ih\,iw*16/9)/2)*2',
    'scale=720:1280',
    'setsar=1',
    'fps=30',
    if (c['punchZoom']) framing(words, c),
    if (c['gospelColorGrade']) 'colorbalance=rm=.06:bm=-.04',
    'ass=${ass.path}:fontsdir=${fonts.path}',
  ];
  final session = await FFmpegKit.executeWithArguments([
    '-y',
    '-ss',
    '${c['startTime']}',
    '-i',
    source,
    '-t',
    '${c['endTime'] - c['startTime']}',
    '-vf',
    filters.join(','),
    if (c['normalizeAudio']) ...['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'],
    '-ar',
    '48000',
    '-c:a',
    'aac',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '$stem.mp4',
  ]);
  if (!ReturnCode.isSuccess(await session.getReturnCode()))
    throw Exception('Render failed. Check source video and free space.');
  final probe = await FFprobeKit.getMediaInformation('$stem.mp4');
  final info = probe.getMediaInformation();
  final stream = info
      ?.getStreams()
      .where((s) => s.getType() == 'video')
      .firstOrNull;
  final seconds = double.tryParse(info?.getDuration() ?? '');
  if (stream?.getWidth() != 720 ||
      stream?.getHeight() != 1280 ||
      seconds == null ||
      !seconds.isFinite ||
      (seconds - (c['endTime'] - c['startTime'])).abs() > .25)
    throw Exception(
      'Output size or duration failed verification. Check the source video.',
    );
}

Future<Uint8List> cover(Data c, [String? url]) async {
  final vertical = c['aspect'] == '9:16';
  final w = vertical ? 720 : 1280, h = vertical ? 1280 : 720;
  final rec = ui.PictureRecorder();
  final canvas = Canvas(rec);
  final rect = Rect.fromLTWH(0, 0, w.toDouble(), h.toDouble());
  if (url != null) {
    final codec = await ui.instantiateImageCodec(
      base64Decode(url.split(',').last),
    );
    final image = (await codec.getNextFrame()).image;
    paintImage(canvas: canvas, rect: rect, image: image, fit: BoxFit.cover);
    image.dispose();
    codec.dispose();
  } else {
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xff0b57d0), Color(0xff08143b)],
        ).createShader(rect),
    );
    void text(String s, double y, double size, Color color) {
      final p = TextPainter(
        text: TextSpan(
          text: s,
          style: TextStyle(
            fontFamily: 'Montserrat',
            fontFamilyFallback: captionFonts,
            fontWeight: FontWeight.bold,
            fontSize: size,
            color: color,
          ),
        ),
        textAlign: TextAlign.center,
        textDirection: TextDirection.ltr,
      )..layout(maxWidth: w * .86);
      p.paint(canvas, Offset((w - p.width) / 2, h * y - p.height / 2));
      p.dispose();
    }

    text('✦', .18, 72, Colors.amber);
    text(c['hookText'], .5, 54, Colors.white);
    text('@holyword', .88, 32, Colors.amber);
  }
  final image = await rec.endRecording().toImage(w, h);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  return bytes!.buffer.asUint8List();
}
