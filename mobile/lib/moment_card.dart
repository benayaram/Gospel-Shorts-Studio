import 'package:flutter/material.dart';
import 'api.dart';
import 'clipping.dart';
import 'render.dart';

class MomentCard extends StatelessWidget {
  const MomentCard({
    super.key,
    required this.clip,
    required this.words,
    required this.toggle,
    required this.watch,
    this.remote = false,
  });
  final Data clip;
  final List words;
  final ValueChanged<bool> toggle;
  final VoidCallback? watch;
  final bool remote;
  @override
  Widget build(BuildContext context) {
    final scores = clip['scores'] as Data?;
    final total = scores?.values.fold<int>(0, (sum, v) => sum + (v as int));
    final passage = words
        .where(
          (w) => w['end'] > clip['startTime'] && w['start'] < clip['endTime'],
        )
        .map((w) => w['text'])
        .join(' ');
    return Card(
      color: Colors.white,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              value: clip['selected'],
              onChanged: (v) => toggle(v!),
              title: Text(
                clip['topic'],
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              subtitle: Text(
                "${stamp(clip['startTime'])} – ${stamp(clip['endTime'])}",
              ),
            ),
            if (total != null)
              Chip(
                backgroundColor: total >= 70
                    ? const Color(0xffdcfce7)
                    : const Color(0xfffff5d5),
                label: Text(
                  '$total/100 · ${total >= 70 ? "Recommended" : "Maybe"}',
                ),
              ),
            const SizedBox(height: 8),
            Text(
              clip['hookText'],
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(clip['whyItWorks']),
            if (clip['peak'] != null)
              Text('Audio peak at ${stamp(clip['peak'])}'),
            const SizedBox(height: 8),
            Text(clip['scriptureRef']),
            if (scores != null)
              ExpansionTile(
                tilePadding: EdgeInsets.zero,
                title: const Text('Score breakdown'),
                children: [
                  for (final pair in weights.entries)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 105,
                            child: Text(
                              pair.key == 'standalone'
                                  ? 'Stands alone'
                                  : pair.key[0].toUpperCase() +
                                        pair.key.substring(1),
                            ),
                          ),
                          Expanded(
                            child: LinearProgressIndicator(
                              value: scores[pair.key] / pair.value,
                            ),
                          ),
                          Text('  ${scores[pair.key]}/${pair.value}'),
                        ],
                      ),
                    ),
                ],
              ),
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              title: const Text('Source transcript'),
              children: [SelectableText(passage)],
            ),
            if (watch != null)
              TextButton.icon(
                onPressed: watch,
                icon: const Icon(Icons.play_circle_outline),
                label: Text(
                  remote ? 'Open at clip start on YouTube' : 'Preview cut',
                ),
              ),
          ],
        ),
      ),
    );
  }
}
