import 'dart:convert';
import 'package:http/http.dart' as http;

const String kApiBaseUrl = 'https://lorak-barbearia.vercel.app';

class AppointmentModel {
  final String id;
  final String phone;
  final String customerName;
  final String serviceId;
  final String serviceName;
  final int durationMinutes;
  final int priceCents;
  final String barberId;
  final String barberName;
  final String date; // YYYY-MM-DD
  final String startTime; // HH:MM
  final String endTime; // HH:MM
  final String notes;
  final String status; // pending | confirmed | rejected | cancelled
  final String rejectionReason;

  AppointmentModel({
    required this.id,
    required this.phone,
    required this.customerName,
    required this.serviceId,
    required this.serviceName,
    required this.durationMinutes,
    required this.priceCents,
    required this.barberId,
    required this.barberName,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.notes,
    required this.status,
    this.rejectionReason = '',
  });

  factory AppointmentModel.fromJson(Map<String, dynamic> json) {
    return AppointmentModel(
      id: (json['id'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      customerName: (json['customerName'] ?? '').toString(),
      serviceId: (json['serviceId'] ?? '').toString(),
      serviceName: (json['serviceName'] ?? '').toString(),
      durationMinutes: (json['durationMinutes'] is num)
          ? (json['durationMinutes'] as num).toInt()
          : 30,
      priceCents:
          (json['priceCents'] is num) ? (json['priceCents'] as num).toInt() : 0,
      barberId: (json['barberId'] ?? '').toString(),
      barberName: (json['barberName'] ?? '').toString(),
      date: (json['date'] ?? '').toString(),
      startTime: (json['startTime'] ?? '').toString(),
      endTime: (json['endTime'] ?? '').toString(),
      notes: (json['notes'] ?? '').toString(),
      status: (json['status'] ?? 'pending').toString(),
      rejectionReason: (json['rejectionReason'] ?? '').toString(),
    );
  }

  String get formattedPrice {
    final reais = (priceCents / 100).toStringAsFixed(2).replaceAll('.', ',');
    return 'R\$ $reais';
  }

  String get formattedDateBR {
    final parts = date.split('-');
    if (parts.length != 3) return date;
    return '${parts[2]}/${parts[1]}/${parts[0]}';
  }

  String get formattedPhone {
    final d = phone.replaceAll(RegExp(r'\D'), '');
    if (d.length == 11) {
      return '(${d.substring(0, 2)}) ${d.substring(2, 7)}-${d.substring(7)}';
    }
    if (d.length == 10) {
      return '(${d.substring(0, 2)}) ${d.substring(2, 6)}-${d.substring(6)}';
    }
    return phone;
  }
}

class GalleryImageModel {
  final String id;
  final String title;
  final String category;
  final String caption;
  final String imageBase64;
  final String createdAt;

  GalleryImageModel({
    required this.id,
    required this.title,
    required this.category,
    required this.caption,
    required this.imageBase64,
    required this.createdAt,
  });

  factory GalleryImageModel.fromJson(Map<String, dynamic> json) {
    return GalleryImageModel(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      category: (json['category'] ?? 'Fade').toString(),
      caption: (json['caption'] ?? '').toString(),
      imageBase64: (json['imageBase64'] ?? '').toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}

class DayScheduleModel {
  final int dayOfWeek;
  final String label;
  final String shortLabel;
  String? open;
  String? close;

  DayScheduleModel({
    required this.dayOfWeek,
    required this.label,
    required this.shortLabel,
    this.open,
    this.close,
  });

  bool get isOpen => open != null && close != null;

  factory DayScheduleModel.fromJson(Map<String, dynamic> json) {
    return DayScheduleModel(
      dayOfWeek: (json['dayOfWeek'] as num).toInt(),
      label: (json['label'] ?? '').toString(),
      shortLabel: (json['shortLabel'] ?? '').toString(),
      open: json['open']?.toString(),
      close: json['close']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'dayOfWeek': dayOfWeek,
        'label': label,
        'shortLabel': shortLabel,
        'open': open,
        'close': close,
      };
}

class BarbershopSettingsModel {
  List<DayScheduleModel> openingHours;
  int slotIntervalMinutes;
  List<String> blockedDates;

  BarbershopSettingsModel({
    required this.openingHours,
    required this.slotIntervalMinutes,
    required this.blockedDates,
  });

  factory BarbershopSettingsModel.fromJson(Map<String, dynamic> json) {
    final hoursList = (json['openingHours'] as List<dynamic>? ?? [])
        .map((e) => DayScheduleModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final blocked = (json['blockedDates'] as List<dynamic>? ?? [])
        .map((e) => e.toString())
        .toList();
    return BarbershopSettingsModel(
      openingHours: hoursList,
      slotIntervalMinutes: (json['slotIntervalMinutes'] is num)
          ? (json['slotIntervalMinutes'] as num).toInt()
          : 30,
      blockedDates: blocked,
    );
  }

  Map<String, dynamic> toJson() => {
        'openingHours': openingHours.map((d) => d.toJson()).toList(),
        'slotIntervalMinutes': slotIntervalMinutes,
        'blockedDates': blockedDates,
      };
}

class LorakApiService {
  static Future<List<AppointmentModel>> fetchAppointments({String? date}) async {
    final uri = date != null && date.isNotEmpty
        ? Uri.parse('$kApiBaseUrl/api/admin/appointments?date=$date')
        : Uri.parse('$kApiBaseUrl/api/admin/appointments');
    final res = await http.get(uri);
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao carregar agendamentos.');
    }
    final list = data['appointments'] as List<dynamic>? ?? [];
    return list
        .map((e) => AppointmentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  static Future<AppointmentModel> updateAppointment(
    String id, {
    String? date,
    String? startTime,
    String? status,
    String? notes,
    String? rejectionReason,
  }) async {
    final uri = Uri.parse('$kApiBaseUrl/api/admin/appointments/$id');
    final body = <String, dynamic>{};
    if (date != null) body['date'] = date;
    if (startTime != null) body['startTime'] = startTime;
    if (status != null) body['status'] = status;
    if (notes != null) body['notes'] = notes;
    if (rejectionReason != null) body['rejectionReason'] = rejectionReason;

    final res = await http.patch(
      uri,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    );
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao atualizar agendamento.');
    }
    return AppointmentModel.fromJson(
        data['appointment'] as Map<String, dynamic>);
  }

  static Future<void> deleteAppointment(String id) async {
    final uri = Uri.parse('$kApiBaseUrl/api/admin/appointments/$id');
    final res = await http.delete(uri);
    if (res.statusCode >= 400) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(data['error'] ?? 'Erro ao excluir agendamento.');
    }
  }

  static Future<List<GalleryImageModel>> fetchGallery() async {
    final uri = Uri.parse('$kApiBaseUrl/api/gallery');
    final res = await http.get(uri);
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao carregar fotos.');
    }
    final list = data['images'] as List<dynamic>? ?? [];
    return list
        .map((e) => GalleryImageModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  static Future<GalleryImageModel> uploadGalleryImage({
    required String title,
    required String category,
    required String caption,
    required String imageBase64,
  }) async {
    final uri = Uri.parse('$kApiBaseUrl/api/gallery');
    final res = await http.post(
      uri,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'title': title,
        'category': category,
        'caption': caption,
        'imageBase64': imageBase64,
      }),
    );
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao enviar foto.');
    }
    return GalleryImageModel.fromJson(data['image'] as Map<String, dynamic>);
  }

  static Future<void> deleteGalleryImage(String id) async {
    final uri = Uri.parse('$kApiBaseUrl/api/gallery/$id');
    final res = await http.delete(uri);
    if (res.statusCode >= 400) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(data['error'] ?? 'Erro ao remover foto.');
    }
  }

  static Future<BarbershopSettingsModel> fetchSettings() async {
    final uri = Uri.parse('$kApiBaseUrl/api/settings');
    final res = await http.get(uri);
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao carregar horários.');
    }
    return BarbershopSettingsModel.fromJson(
        data['settings'] as Map<String, dynamic>);
  }

  static Future<BarbershopSettingsModel> saveSettings(
      BarbershopSettingsModel settings) async {
    final uri = Uri.parse('$kApiBaseUrl/api/settings');
    final res = await http.put(
      uri,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(settings.toJson()),
    );
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Erro ao salvar horários.');
    }
    return BarbershopSettingsModel.fromJson(
        data['settings'] as Map<String, dynamic>);
  }
}
