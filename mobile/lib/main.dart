import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:file_picker/file_picker.dart';
import 'package:video_player/video_player.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:archive/archive_io.dart';
import 'api.dart';
import 'clipping.dart';
import 'moment_card.dart';
import 'render.dart';

void main() => runApp(
  MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'Holy Word',
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: const Color(0xff0b57d0),
        primary: const Color(0xff0b57d0),
      ),
      scaffoldBackgroundColor: const Color(0xfff8fafc),
      inputDecorationTheme: const InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(14)),
        ),
      ),
    ),
    home: const Studio(),
  ),
);

class Studio extends StatefulWidget {
  const Studio({super.key, this.api});
  final StudioApi? api;
  @override
  State<Studio> createState() => _StudioState();
}

class _StudioState extends State<Studio> {
  late final api = widget.api ?? StudioApi();
  final fields = {
    'name': 'Holy Word',
    'handle': '@holyword_2023',
    'audience': 'Youth and young adults',
    'url': '',
    'transcript': '',
    'focus': '',
  }.map((k, v) => MapEntry(k, TextEditingController(text: v)));
  String language = 'English', status = '', mode = '';
  int step = 0, index = 0;
  Data? project;
  String method = 'AI clipping', length = '20–45 seconds', count = '5';
  bool youtube = true;
  String? sourceError;
  bool get fromAudio =>
      !youtube && source != null && fields['transcript']!.text.trim().isEmpty;
  SoundScan? audio;
  String? scannedLanguage;
  Data? reviewing;
  void progress(String text) {
    if (mounted) setState(() => status = text);
  }

  VideoPlayerController? player;
  String? source;
  final images = <Data, Uint8List>{};
  final files = <File>[];
  List<Data> get clips => List<Data>.from(project?['clips'] ?? []);
  List<Data> get chosen => clips.where((c) => c['selected'] == true).toList();
  bool dirty = false;
  double get duration => (player?.value.duration.inMilliseconds ?? 0) / 1000;
  @override
  void dispose() {
    player?.dispose();
    api.client.close();
    for (final f in fields.values) {
      f.dispose();
    }
    super.dispose();
  }

  void message(String s) {
    if (mounted)
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s)));
  }

  Future<void> run(String label, Future<void> Function() task) async {
    if (status.isNotEmpty) return;
    setState(() => status = label);
    try {
      await task();
    } catch (e) {
      message(e.toString());
    } finally {
      if (mounted) setState(() => status = '');
    }
  }

  void move(int n) {
    setState(() {
      step = n;
      index = 0;
    });
    player?.pause();
    if (n == 2) seek();
  }

  void seek() {
    player?.seekTo(
      Duration(milliseconds: (chosen[index]['startTime'] * 1000).round()),
    );
  }

  void modify(Data c, String key, dynamic v) {
    setState(() {
      dirty = true;
      c[key] = v;
      if (key == 'startTime' || key == 'endTime') {
        c.remove('scores');
        c.remove('peak');
      }
      files.clear();
      if (key == 'aspect' || key == 'hookText') images.remove(c);
    });
  }

  Future<void> pick() async {
    final result = await FilePicker.platform.pickFiles(type: FileType.video);
    final path = result?.files.single.path;
    if (path == null) return;
    final next = VideoPlayerController.file(File(path));
    try {
      await next.initialize();
    } catch (_) {
      await next.dispose();
      rethrow;
    }
    if (!mounted) {
      await next.dispose();
      return;
    }
    await player?.dispose();
    player = next;
    if (step == 0) {
      if (source != null || youtube) fields['transcript']!.clear();
      fields['url']!.clear();
      youtube = false;
      sourceError = null;
    }
    source = path;
    audio = null;
    files.clear();
    next.addListener(() {
      if (!next.value.isPlaying) return;
      final active = reviewing ?? (step == 2 ? chosen[index] : null);
      if (active != null &&
          next.value.position.inMilliseconds >= active['endTime'] * 1000) {
        next.pause();
        next.seekTo(
          Duration(milliseconds: (active['startTime'] * 1000).round()),
        );
      }
    });
    if (step == 2) seek();
  }

  Future<void> analyze() async {
    final profile = {
      for (final k in ['name', 'handle', 'audience']) k: fields[k]!.text.trim(),
      'language': language,
    };
    final url = youtube ? fields['url']!.text.trim() : '',
        text = fields['transcript']!.text.trim();
    if (profile.values.any((value) => value.isEmpty) ||
        !profile['handle']!.startsWith('@'))
      throw Exception(
        'Complete the ministry profile and include @ in the handle.',
      );
    if (text.isEmpty && url.isEmpty && !fromAudio)
      throw Exception(
        youtube
            ? 'Enter a public video link or use the original file.'
            : 'Choose a video with a spoken audio track.',
      );
    final local = !youtube && source != null;
    if (local && (duration <= 0 || duration > 28800))
      throw Exception('Choose a playable recording of up to eight hours.');
    final ai = method == 'AI clipping';
    if (local &&
        (ai || fromAudio) &&
        (audio == null ||
            scannedLanguage != language ||
            (fromAudio && audio!.words.isEmpty))) {
      audio = await scanAudio(
        api,
        source!,
        duration,
        language,
        fromAudio,
        progress,
      );
      scannedLanguage = language;
    }
    progress(
      url.isNotEmpty && text.isEmpty
          ? (ai
                ? 'Checking captions and analyzing the recording…'
                : 'Checking YouTube captions…')
          : ai
          ? 'Scoring hooks, context and payoffs…'
          : 'Finding sentence cuts…',
    );
    final data = await api.request('analyze-transcript', {
      'profile': profile,
      'url': url,
      'transcript': text,
      'method': ai ? 'ai' : 'basic',
      'length': lengths[length],
      'count': int.parse(count),
      'focus': fields['focus']!.text.trim(),
      if (fromAudio) 'words': audio!.words,
      if (local && audio != null && ai) 'levels': audio!.levels,
      if (local) 'duration': duration,
    });
    final String name = url.isNotEmpty
        ? data['sourceUrl'] ?? url
        : (local ? source!.split('/').last : 'Transcript');
    // Never render a link analysis against a previous local source.
    if (!local) {
      await player?.dispose();
      player = null;
      source = null;
      audio = null;
    }
    if (!mounted) return;
    project = {
      'id': const Uuid().v4(),
      'source': name.length > 180 ? name.substring(0, 180) : name,
      'profile': profile,
      'words': data['words'],
      'clips': data['clips'],
    };
    mode = [
      data['mode'],
      fromAudio ? audio!.engine : data['timing'],
      if (ai && audio != null && audio!.levels.isNotEmpty)
        'Audio energy analyzed',
    ].join(' · ');
    images.clear();
    files.clear();
    dirty = true;
    move(1);
  }

  Future<bool> discard() async =>
      !dirty ||
      await showDialog<bool>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Discard unsaved edits?'),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx, false),
                  child: const Text('Cancel'),
                ),
                FilledButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: const Text('Discard'),
                ),
              ],
            ),
          ) ==
          true;
  Future<void> library() async {
    final items = await api.projects();
    if (!mounted) return;
    if (items.isEmpty) {
      message('No projects saved on this device yet.');
      return;
    }
    final item = await showModalBottomSheet<Data>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final p in items)
              ListTile(
                title: Text(p['source']),
                subtitle: Text(p['profile']['name']),
                onTap: () => Navigator.pop(ctx, p),
              ),
          ],
        ),
      ),
    );
    if (item == null || !await discard()) return;
    await player?.dispose();
    player = null;
    source = null;
    audio = null;
    sourceError = null;
    youtube = youtubeMoment(item['source'], 0) != null;
    images.clear();
    files.clear();
    for (final k in fields.keys) {
      fields[k]!.text = item['profile'][k] ?? '';
    }
    if (youtube) fields['url']!.text = item['source'];
    language = item['profile']['language'];
    project = item;
    dirty = false;
    mode = 'Saved project · attach the same video to render';
    move(1);
  }

  Uri? linkFor(Data c) => youtubeMoment(project!['source'], c['startTime']);
  Future<void> openMoment(Data c) async {
    final uri = linkFor(c);
    if (uri == null ||
        !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      throw Exception(
        'Could not open YouTube. Attach the original video to preview.',
      );
    }
  }

  Future<void> watch(Data c) async {
    final v = player;
    if (v == null) return;
    reviewing = c;
    try {
      await v.seekTo(Duration(milliseconds: (c['startTime'] * 1000).round()));
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => Dialog(
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                preview(c, v),
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Close preview'),
                ),
              ],
            ),
          ),
        ),
      );
    } finally {
      reviewing = null;
      await v.pause();
    }
  }

  String? get exportIssue {
    if (chosen.isEmpty) return 'Select at least one clip.';
    if (source == null || player == null)
      return 'Choose the original video to render on this device.';
    if (overlaps(chosen))
      return 'Selected clips overlap. Adjust the cuts in the editor.';
    if (chosen.any(
      (c) => c['endTime'] > duration + .05 || c['hookText'].trim().isEmpty,
    ))
      return 'Check hook text and ensure each cut fits the original recording.';
    return null;
  }

  Future<void> export() async {
    final issue = exportIssue;
    if (issue != null) throw Exception(issue);
    files.clear();
    final dir = await (await getTemporaryDirectory()).createTemp('holyword');
    final zip = ZipFileEncoder()..create('${dir.path}/HolyWord.zip');
    try {
      for (final (i, c) in chosen.indexed) {
        setState(() => status = 'Rendering ${i + 1} of ${chosen.length}');
        final stem = '${dir.path}/clip-${i + 1}';
        await render(source!, dir, stem, c, project!['words']);
        final output = [
          File('$stem.mp4'),
          await File('$stem.png').writeAsBytes(images[c] ?? await cover(c)),
          await File('$stem.txt').writeAsString(
            const JsonEncoder.withIndent('  ').convert(c['seoMetadata']),
          ),
        ];
        for (final file in output) {
          await zip.addFile(file);
          files.add(file);
        }
      }
    } finally {
      await zip.close();
    }
    files.insert(0, File('${dir.path}/HolyWord.zip'));
  }

  Widget title(String text) => Text(
    text,
    style: const TextStyle(
      fontFamily: 'Montserrat',
      fontSize: 21,
      fontWeight: FontWeight.bold,
      color: Color(0xff0d1b4c),
    ),
  );
  Widget button(String text, IconData icon, VoidCallback? action) =>
      FilledButton.icon(
        style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
        onPressed: action,
        icon: Icon(icon),
        label: Text(text),
      );
  Widget input(String k, String label, {int lines = 1}) => TextField(
    key: ValueKey(k),
    controller: fields[k],
    onChanged: (k == 'transcript' || k == 'url')
        ? (_) => setState(() => sourceError = null)
        : null,
    maxLines: lines,
    decoration: InputDecoration(labelText: label),
  );
  Widget menu(
    String label,
    String value,
    List<String> options,
    ValueChanged<String> change,
  ) => DropdownButtonFormField<String>(
    key: ValueKey(label),
    initialValue: value,
    decoration: InputDecoration(labelText: label),
    items: [
      for (final s in options)
        DropdownMenuItem(value: s, child: Text(s.replaceAll('_', ' '))),
    ],
    onChanged: (v) => change(v!),
  );
  Widget attach() => OutlinedButton.icon(
    onPressed: () => run('Opening video', pick),
    icon: const Icon(Icons.video_file_outlined),
    label: Text(
      source == null || (youtube && step == 0)
          ? (youtube && step == 0
                ? 'Use the video file instead'
                : 'Attach local video')
          : 'Replace video · ${duration.toStringAsFixed(1)} s',
    ),
  );
  List<Widget> setup() => [
    Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          colors: [Color(0xff0d1b4c), Color(0xff0b57d0)],
        ),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.auto_awesome, color: Colors.amber),
          SizedBox(height: 14),
          Text(
            'Gospel Shorts Studio',
            style: TextStyle(
              fontFamily: 'Montserrat',
              fontSize: 25,
              color: Colors.white,
              fontWeight: FontWeight.bold,
            ),
          ),
          Text(
            'Turn a sermon into shareable moments.',
            style: TextStyle(color: Colors.white),
          ),
        ],
      ),
    ),
    title('Ministry profile'),
    input('name', 'Ministry name'),
    input('handle', 'YouTube handle'),
    input('audience', 'Audience'),
    menu('Language', language, [
      'English',
      'Telugu',
      'Hindi',
      'Tamil',
      'Malayalam',
    ], (v) => language = v),
    title('Video source'),
    SegmentedButton<bool>(
      segments: const [
        ButtonSegment(value: true, label: Text('YouTube')),
        ButtonSegment(value: false, label: Text('On device')),
      ],
      selected: {youtube},
      onSelectionChanged: (value) => setState(() {
        if (youtube != value.single) fields['transcript']!.clear();
        youtube = value.single;
        sourceError = null;
      }),
    ),
    if (youtube) ...[
      input('url', 'YouTube video or livestream URL'),
      Text(
        method == 'AI clipping'
            ? 'Use a public video or a finished livestream. If captions are unavailable, Gemini analyzes the recording from its public link.'
            : 'Basic uses public captions. Choose AI clipping for a recording without captions.',
      ),
    ],
    if (sourceError != null)
      Text(
        sourceError!,
        style: TextStyle(color: Theme.of(context).colorScheme.error),
      ),
    if (sourceError == null || !youtube) attach(),
    if (youtube)
      const Text(
        'Open highlights on YouTube. MP4 export uses the original file on this device.',
      ),
    ExpansionTile(
      key: ValueKey('captions-$youtube'),
      tilePadding: EdgeInsets.zero,
      title: const Text('Optional transcript or captions'),
      subtitle: const Text('Pasted text overrides automatic transcription.'),
      children: [input('transcript', 'Transcript, SRT or WebVTT', lines: 4)],
    ),
    title('Clip selection'),
    menu('Method', method, [
      'AI clipping',
      'Basic sentence cuts',
    ], (v) => setState(() => method = v)),
    if (method == 'AI clipping')
      menu(
        'Clip length',
        length,
        lengths.keys.toList(),
        (v) => setState(() => length = v),
      ),
    menu(
      'Maximum clips',
      count,
      List.generate(8, (i) => '${i + 1}'),
      (v) => setState(() => count = v),
    ),
    if (method == 'AI clipping')
      TextField(
        controller: fields['focus'],
        maxLength: 240,
        decoration: const InputDecoration(
          labelText: 'Focus (optional)',
          hintText: 'Hope in difficult times',
        ),
      ),
    Text(
      method == 'AI clipping'
          ? 'Gemini looks for complete ideas. Scores of 70 or more are recommended. Scores from 55 to 69 need review.'
          : 'Basic mode uses sentence boundaries without AI scores. Include at least three thoughts.',
    ),
    if (fromAudio)
      const Text(
        'Tapping the button sends audio in 90-second sections to the studio server and its speech provider for transcription. The video stays on your phone.',
      ),
    button(
      fromAudio ? 'Transcribe audio and find clips' : 'Find peak moments',
      Icons.auto_awesome,
      () => run('Finding moments', () async {
        if (!await discard()) return;
        sourceError = null;
        try {
          await analyze();
        } catch (error) {
          if (!mounted) return;
          sourceError = error.toString().replaceFirst('Exception: ', '');
          message(sourceError!);
        }
      }),
    ),
    if (sourceError != null && youtube) attach(),
  ];
  List<Widget> moments() => [
    title('Peak moments'),
    Text(mode),
    if (player == null)
      const Text(
        'Attach the original recording to export MP4s. Selections and edits are preserved.',
      ),
    if (player != null && clips.any((c) => c['endTime'] > duration + .05))
      const Text(
        'Some cuts exceed the duration of this file. Choose the full recording.',
      ),
    TextButton(
      onPressed: () {
        final all = chosen.length == clips.length;
        for (final c in clips) {
          modify(c, 'selected', !all);
        }
      },
      child: Text(
        chosen.length == clips.length ? 'Clear selection' : 'Select all',
      ),
    ),
    attach(),
    for (final c in clips)
      MomentCard(
        clip: c,
        words: project!['words'],
        toggle: (v) => modify(c, 'selected', v),
        remote: player == null,
        watch: player != null
            ? () => watch(c)
            : linkFor(c) == null
            ? null
            : () => run('Opening YouTube', () => openMoment(c)),
      ),
    button(
      'Edit selected (${chosen.length})',
      Icons.tune,
      chosen.isEmpty ? null : () => move(2),
    ),
  ];
  Widget preview(Data c, VideoPlayerController v) => Center(
    child: SizedBox(
      width: 210,
      child: AspectRatio(
        aspectRatio: 9 / 16,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: ValueListenableBuilder<VideoPlayerValue>(
            valueListenable: v,
            builder: (_, state, child) {
              final t = state.position.inMilliseconds / 1000;
              final word = (project!['words'] as List)
                  .where((w) => w['start'] <= t && w['end'] > t)
                  .firstOrNull;
              return GestureDetector(
                onTap: () {
                  if (state.isPlaying) {
                    v.pause();
                  } else {
                    v.play();
                  }
                },
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    FittedBox(
                      fit: BoxFit.cover,
                      child: SizedBox(
                        width: state.size.width,
                        height: state.size.height,
                        child: VideoPlayer(v),
                      ),
                    ),
                    if (c['watermarkLogo'] == true)
                      const Positioned(
                        top: 10,
                        right: 12,
                        child: Text(
                          '@holyword',
                          style: TextStyle(
                            fontSize: 10,
                            color: Colors.white,
                            shadows: [
                              Shadow(blurRadius: 3, color: Colors.black),
                            ],
                          ),
                        ),
                      ),
                    if (t < c['startTime'] + 3)
                      Positioned(
                        top: 36,
                        left: 10,
                        right: 10,
                        child: Text(
                          c['hookText'],
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: 'Montserrat',
                            fontFamilyFallback: captionFonts,
                            color: Colors.white,
                            backgroundColor: Colors.black87,
                          ),
                        ),
                      ),
                    if (word != null)
                      Positioned(
                        bottom: 65,
                        left: 6,
                        right: 6,
                        child: Text(
                          word['text'],
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontFamily: c['style'] == 'telugu_display'
                                ? 'Ramabhadra'
                                : 'Montserrat',
                            fontFamilyFallback: captionFonts,
                            fontSize: 20,
                            backgroundColor: Colors.black87,
                            color: c['style'] == 'clean_box'
                                ? Colors.white
                                : Colors.amber,
                          ),
                        ),
                      ),
                    if (!state.isPlaying)
                      const Icon(
                        Icons.play_circle,
                        color: Colors.white,
                        size: 52,
                      ),
                  ],
                ),
              );
            },
          ),
        ),
      ),
    ),
  );
  List<Widget> editor() {
    final c = chosen[index];
    final seo = c['seoMetadata'] as Data;
    return [
      title('Reel studio'),
      Wrap(
        spacing: 8,
        children: [
          for (int i = 0; i < chosen.length; i++)
            ChoiceChip(
              label: Text('Clip ${i + 1}'),
              selected: index == i,
              onSelected: (_) {
                player?.pause();
                setState(() => index = i);
                seek();
              },
            ),
        ],
      ),
      attach(),
      if (player != null)
        preview(c, player!)
      else if (linkFor(c) != null)
        TextButton.icon(
          onPressed: () => run('Opening YouTube', () => openMoment(c)),
          icon: const Icon(Icons.open_in_new),
          label: const Text('Open at clip start on YouTube'),
        ),
      for (final k in ['startTime', 'endTime'])
        Row(
          children: [
            Expanded(
              child: Text(
                "${k == 'startTime' ? 'Start' : 'End'}  ${stamp(c[k])}",
              ),
            ),
            for (final d in [-5, 5])
              TextButton(
                onPressed: () {
                  final value = snap(
                    project!['words'],
                    k,
                    ((c[k] as num) + d).clamp(
                      0,
                      duration > 0 ? duration : 28800,
                    ),
                  );
                  if (k == 'startTime'
                      ? value < c['endTime']
                      : value > c['startTime']) {
                    modify(c, k, value);
                    seek();
                  }
                },
                child: Text(d < 0 ? '−5s' : '+5s'),
              ),
          ],
        ),
      const Text(
        'Changes snap to the nearest word. Recheck the hook and SEO after trimming.',
      ),
      Text(c['dramatizedLabel']),
      TextFormField(
        initialValue: c['hookText'],
        maxLength: 80,
        onChanged: (v) => modify(c, 'hookText', v),
        decoration: const InputDecoration(
          labelText: 'Opening hook · 3 seconds',
        ),
      ),
      menu('Captions', c['style'], [
        'bold_gold',
        'clean_box',
        'telugu_display',
      ], (v) => modify(c, 'style', v)),
      const Text('Effects apply during export.'),
      for (final e in {
        'punchZoom': 'Punch zoom',
        'gospelColorGrade': 'Warm color',
        'normalizeAudio': 'Normalize audio',
        'watermarkLogo': '@holyword watermark',
      }.entries)
        SwitchListTile(
          title: Text(e.value),
          value: c[e.key],
          onChanged: (v) => modify(c, e.key, v),
        ),
      title('Thumbnail'),
      menu('Aspect ratio', c['aspect'], [
        '9:16',
        '16:9',
      ], (v) => modify(c, 'aspect', v)),
      button(
        'Generate thumbnail',
        Icons.image,
        () => run('Creating cover', () async {
          final data = await api.request('generate-thumbnail', {
            for (final k in ['topic', 'hookText', 'aspect']) k: c[k],
          });
          images[c] = await cover(c, data['imageUrl']);
          message(data['prompt']);
        }),
      ),
      if (images[c] != null) Image.memory(images[c]!, height: 245),
      title('Ministry SEO'),
      Text(c['scriptureRef']),
      for (final s in [
        ...seo['titles'],
        seo['description'],
        seo['hashtags'],
        seo['pinnedComment'],
      ])
        ListTile(
          title: Text(s),
          trailing: IconButton(
            icon: const Icon(Icons.copy),
            onPressed: () {
              Clipboard.setData(ClipboardData(text: s));
              message('Copied');
            },
          ),
        ),
      button('Review exports', Icons.arrow_forward, () {
        player?.pause();
        setState(() => step = 3);
      }),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final busy = status.isNotEmpty;
    return PopScope(
      canPop: !busy && step == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && !busy && step > 0) move(step - 1);
      },
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Holy Word'),
          leading: step == 0
              ? const Icon(Icons.menu_book, color: Color(0xff0b57d0))
              : BackButton(onPressed: busy ? null : () => move(step - 1)),
          actions: [
            if (step > 0)
              IconButton(
                tooltip: 'Save project',
                icon: const Icon(Icons.save_outlined),
                onPressed: busy
                    ? null
                    : () => run('Saving', () async {
                        message(await api.save(project!));
                        dirty = false;
                      }),
              ),
            IconButton(
              tooltip: 'My projects',
              icon: const Icon(Icons.folder_open),
              onPressed: busy ? null : () => run('Loading projects', library),
            ),
          ],
        ),
        body: SafeArea(
          child: Column(
            children: [
              LinearProgressIndicator(value: busy ? null : (step + 1) / 4),
              if (busy)
                Padding(padding: const EdgeInsets.all(14), child: Text(status)),
              Expanded(
                child: AbsorbPointer(
                  absorbing: busy,
                  child: ListView(
                    key: ValueKey('$step-$index'),
                    padding: const EdgeInsets.all(18),
                    children: [
                      for (final w in (switch (step) {
                        0 => setup(),
                        1 => moments(),
                        2 => editor(),
                        _ => [
                          title('Export queue'),
                          attach(),
                          if (exportIssue != null) Text(exportIssue!),
                          for (final c in chosen) Text(c['topic']),
                          const Text(
                            'Keep the app open. Clips render one at a time at 720 × 1280.',
                          ),
                          button(
                            'Render clips',
                            Icons.movie_creation_outlined,
                            exportIssue != null
                                ? null
                                : () => run('Preparing', export),
                          ),
                          if (files.isNotEmpty)
                            const Text(
                              'MP4 dimensions and duration verified. Tap a file to share or save.',
                            ),
                          for (final f in files)
                            ListTile(
                              title: Text(f.uri.pathSegments.last),
                              trailing: const Icon(Icons.share),
                              onTap: () => run('Sharing', () async {
                                await SharePlus.instance.share(
                                  ShareParams(files: [XFile(f.path)]),
                                );
                              }),
                            ),
                        ],
                      }))
                        Padding(
                          padding: const EdgeInsets.only(bottom: 14),
                          child: w,
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
