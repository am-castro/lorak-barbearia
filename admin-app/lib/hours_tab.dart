import 'package:flutter/material.dart';
import 'api_service.dart';

class HoursTab extends StatefulWidget {
  const HoursTab({super.key});

  @override
  State<HoursTab> createState() => _HoursTabState();
}

class _HoursTabState extends State<HoursTab> {
  BarbershopSettingsModel? _settings;
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await LorakApiService.fetchSettings();
      if (!mounted) return;
      setState(() => _settings = s);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  TimeOfDay _parseTime(String? hhmm, int fallbackHour) {
    if (hhmm == null) return TimeOfDay(hour: fallbackHour, minute: 0);
    final parts = hhmm.split(':');
    if (parts.length != 2) return TimeOfDay(hour: fallbackHour, minute: 0);
    return TimeOfDay(
      hour: int.tryParse(parts[0]) ?? fallbackHour,
      minute: int.tryParse(parts[1]) ?? 0,
    );
  }

  String _formatTime(TimeOfDay t) =>
      '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  Future<void> _pickTime(DayScheduleModel day, bool isOpenField) async {
    final initial = _parseTime(
      isOpenField ? day.open : day.close,
      isOpenField ? 10 : 18,
    );
    final picked = await showTimePicker(context: context, initialTime: initial);
    if (picked == null) return;
    setState(() {
      if (isOpenField) {
        day.open = _formatTime(picked);
        day.close ??= '18:30';
      } else {
        day.close = _formatTime(picked);
        day.open ??= '10:00';
      }
    });
  }

  Future<void> _addBlockedDate() async {
    final s = _settings;
    if (s == null) return;
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null) return;
    final dateStr =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    if (!s.blockedDates.contains(dateStr)) {
      setState(() {
        s.blockedDates.add(dateStr);
        s.blockedDates.sort();
      });
    }
  }

  Future<void> _save() async {
    final s = _settings;
    if (s == null) return;
    setState(() => _saving = true);
    try {
      final saved = await LorakApiService.saveSettings(s);
      if (!mounted) return;
      setState(() => _settings = saved);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Horários atualizados no site com sucesso!'),
          backgroundColor: Color(0xFF10B981),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: Colors.redAccent,
        ),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(
        child: CircularProgressIndicator(color: Color(0xFFF97316)),
      );
    }

    if (_error != null || _settings == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error ?? 'Erro ao carregar configurações.',
                  style: const TextStyle(color: Colors.redAccent)),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _load,
                child: const Text('Tentar novamente'),
              ),
            ],
          ),
        ),
      );
    }

    final settings = _settings!;

    return RefreshIndicator(
      color: const Color(0xFFF97316),
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 32),
        children: [
          const Text(
            'Horário Semanal da Barbearia',
            style: TextStyle(
              color: Colors.white,
              fontSize: 17,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Ative ou feche dias e toque nos horários para alterar. Ao salvar, o site atualiza na hora.',
            style: TextStyle(color: Colors.white60, fontSize: 12),
          ),
          const SizedBox(height: 14),
          ...settings.openingHours.map((day) {
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF121216),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFF27272A)),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          day.label,
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w600,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      Text(
                        day.isOpen ? 'Aberta' : 'Fechada',
                        style: TextStyle(
                          fontSize: 12,
                          color: day.isOpen
                              ? const Color(0xFF34D399)
                              : Colors.white38,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Switch(
                        value: day.isOpen,
                        activeThumbColor: const Color(0xFFF97316),
                        onChanged: (val) {
                          setState(() {
                            if (val) {
                              day.open = '10:00';
                              day.close =
                                  day.dayOfWeek == 6 ? '16:00' : '18:30';
                            } else {
                              day.open = null;
                              day.close = null;
                            }
                          });
                        },
                      ),
                    ],
                  ),
                  if (day.isOpen) ...[
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () => _pickTime(day, true),
                            icon: const Icon(Icons.wb_sunny_outlined,
                                size: 15, color: Color(0xFFF97316)),
                            label: Text('Abre: ${day.open}'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: Colors.white,
                              side: const BorderSide(color: Color(0xFF27272A)),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () => _pickTime(day, false),
                            icon: const Icon(Icons.nightlight_outlined,
                                size: 15, color: Color(0xFFF97316)),
                            label: Text('Fecha: ${day.close}'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: Colors.white,
                              side: const BorderSide(color: Color(0xFF27272A)),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            );
          }),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF121216),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFF27272A)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Intervalo entre horários disponíveis',
                  style: TextStyle(
                      color: Colors.white, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  children: [15, 20, 30, 45, 60].map((min) {
                    final selected = settings.slotIntervalMinutes == min;
                    return ChoiceChip(
                      label: Text('$min min'),
                      selected: selected,
                      selectedColor: const Color(0xFFF97316),
                      backgroundColor: const Color(0xFF1A1A20),
                      labelStyle: TextStyle(
                        color: selected ? Colors.black : Colors.white70,
                        fontWeight: FontWeight.w600,
                      ),
                      onSelected: (_) =>
                          setState(() => settings.slotIntervalMinutes = min),
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF121216),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFF27272A)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Folgas / Feriados Bloqueados',
                        style: TextStyle(
                            color: Colors.white, fontWeight: FontWeight.w600),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: _addBlockedDate,
                      icon: const Icon(Icons.add, size: 18),
                      label: const Text('Bloquear data'),
                    ),
                  ],
                ),
                if (settings.blockedDates.isEmpty)
                  const Text(
                    'Nenhuma data extra bloqueada.',
                    style: TextStyle(color: Colors.white38, fontSize: 12),
                  )
                else
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: settings.blockedDates.map((d) {
                      final br = d.split('-').reversed.join('/');
                      return Chip(
                        backgroundColor: const Color(0xFF1E1E24),
                        label: Text(br,
                            style: const TextStyle(color: Colors.white)),
                        deleteIcon:
                            const Icon(Icons.close, size: 16, color: Colors.redAccent),
                        onDeleted: () =>
                            setState(() => settings.blockedDates.remove(d)),
                      );
                    }).toList(),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFF97316),
              foregroundColor: Colors.black,
              padding: const EdgeInsets.symmetric(vertical: 15),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: _saving ? null : _save,
            icon: _saving
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.black,
                    ),
                  )
                : const Icon(Icons.save_outlined),
            label: Text(
              _saving ? 'Salvando...' : 'Salvar Horários no Site',
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
            ),
          ),
        ],
      ),
    );
  }
}
