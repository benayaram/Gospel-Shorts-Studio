import 'dart:convert';
import 'dart:typed_data';
import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

typedef Data = Map<String, dynamic>;
const origin = 'https://gospel-shorts-studio.onrender.com';

class StudioApi {
  final client = http.Client();
  final storage = const FlutterSecureStorage();
  Future<dynamic> request(String route, [Data? body]) async {
    final headers = {'Content-Type': 'application/json'};
    if (route == 'projects') {
      final key = await storage.read(key: 'device');
      final id = key ?? const Uuid().v4();
      if (key == null) await storage.write(key: 'device', value: id);
      headers['Authorization'] = 'Bearer $id';
    }
    final uri = Uri.parse('$origin/api/$route');
    final response =
        await (body == null
                ? client.get(uri, headers: headers)
                : client.post(uri, headers: headers, body: jsonEncode(body)))
            .timeout(const Duration(seconds: 120));
    return decode(response);
  }

  Future<Data> transcribe(Uint8List bytes, String language) async {
    final uri = Uri.parse(
      '$origin/api/transcribe',
    ).replace(queryParameters: {'language': language});
    final response = await client
        .post(
          uri,
          body: bytes,
          headers: {'Content-Type': 'application/octet-stream'},
        )
        .timeout(const Duration(seconds: 120));
    return decode(response) as Data;
  }

  dynamic decode(http.Response response) {
    dynamic value;
    try {
      value = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      throw Exception('Server unavailable. Try again in a minute.');
    }
    if (response.statusCode != 200)
      throw Exception(
        value is Map ? value['error'] ?? 'Request failed' : 'Request failed',
      );
    return value;
  }

  Future<List<Data>> projects() async {
    final remote = List<Data>.from(await request('projects'));
    final local = List<Data>.from(
      jsonDecode(await storage.read(key: 'local') ?? '[]'),
    );
    return [
      ...remote,
      ...local.where((p) => !remote.any((q) => q['id'] == p['id'])),
    ];
  }

  Future<String> save(Data project) async {
    final result = await request('projects', project);
    if (result['storage'] == 'atlas') return 'Saved to Atlas';
    final old = List<Data>.from(
      jsonDecode(await storage.read(key: 'local') ?? '[]'),
    );
    await storage.write(
      key: 'local',
      value: jsonEncode([
        project,
        ...old.where((p) => p['id'] != project['id']).take(9),
      ]),
    );
    return 'Saved on this phone';
  }
}
