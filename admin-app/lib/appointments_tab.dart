import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'api_service.dart';

class AppointmentsTab extends StatefulWidget {
  const AppointmentsTab({super.key});

  @override
  State<AppointmentsTab> createState() => _AppointmentsTabState();
}

class _AppointmentsTabState extends State<AppointmentsTab> {
  List<AppointmentModel> _all = [];
  bool _loading = true;
  String? _error;
  String _filter = 'pending'; // pending | upcoming | today | all | date
  String? _pickedDate;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String _todayStr() {
    final now = DateTime.now();
    return '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await LorakApiService.fetchAppointments();
      if (!mounted) return;
      setState(() => _all = list);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  int get _pendingCount => _all.where((a) => a.status == 'pending').length;

  List<AppointmentModel> get _filtered {
    final today = _todayStr();
    if (_filter == 'pending') {
      return _all.where((a) => a.status == 'pending').toList();
    }
    if (_filter == 'today') {
      return _all.where((a) => a.date == today).toList();
    }
    if (_filter == 'date' && _pickedDate != null) {
      return _all.where((a) => a.date == _pickedDate).toList();
    }
    if (_filter == 'upcoming') {
      return _all
          .where((a) =>
              (a.status == 'confirmed' || a.status == 'pending') &&
              a.date.compareTo(today) >= 0)
          .toList();
    }
    return _all;
  }

  Future<void> _sendWhatsAppMessage(AppointmentModel appt, String text) async {
    final digits = appt.phone.replaceAll(RegExp(r'\D'), '');
    final full = digits.startsWith('55') ? digits : '55$digits';
    final msg = Uri.encodeComponent(text);
    final url = Uri.parse('https://wa.me/$full?text=$msg');
    if (await canLaunchUrl(url)) {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Não foi possível abrir o WhatsApp neste aparelho.'),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  Future<void> _openApproveSheet(AppointmentModel appt) async {
    final defaultMsg =
        'Olá ${appt.customerName}! Aqui é a ${appt.barberName} da Lorak Barbearia 💈 Seu agendamento de ${appt.serviceName} no dia ${appt.formattedDateBR} às ${appt.startTime} foi APROVADO! Te aguardo na Av. Heráclito Graça, 718 — Centro.';
    final msgCtrl = TextEditingController(text: defaultMsg);
    bool saving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF121216),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            Future<void> confirmApproval(bool openWhatsApp) async {
              setModalState(() => saving = true);
              try {
                await LorakApiService.updateAppointment(
                  appt.id,
                  status: 'confirmed',
                );
                if (!ctx.mounted) return;
                Navigator.pop(ctx);
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Agendamento aprovado com sucesso!'),
                    backgroundColor: Color(0xFF10B981),
                  ),
                );
                _load();
                if (openWhatsApp) {
                  await _sendWhatsAppMessage(appt, msgCtrl.text.trim());
                }
              } catch (e) {
                setModalState(() => saving = false);
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(e.toString().replaceFirst('Exception: ', '')),
                    backgroundColor: Colors.redAccent,
                  ),
                );
              }
            }

            return Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                20,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 24,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: const Color(0xFF10B981).withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.check_circle_outline,
                              color: Color(0xFF34D399)),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Aprovar Agendamento',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 18,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              Text(
                                '${appt.customerName} • ${appt.formattedDateBR} às ${appt.startTime}',
                                style: const TextStyle(
                                    color: Colors.white60, fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Mensagem para enviar no WhatsApp (pode editar):',
                      style: TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                          fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: msgCtrl,
                      maxLines: 5,
                      style: const TextStyle(color: Colors.white, fontSize: 13),
                      decoration: InputDecoration(
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF25D366),
                        foregroundColor: Colors.black,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: saving ? null : () => confirmApproval(true),
                      icon: saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                  strokeWidth: 2, color: Colors.black),
                            )
                          : const Icon(Icons.chat),
                      label: const Text(
                        'Aprovar e Enviar no WhatsApp',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white70,
                        side: const BorderSide(color: Color(0xFF27272A)),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      onPressed: saving ? null : () => confirmApproval(false),
                      child: const Text('Apenas Aprovar (sem abrir WhatsApp)'),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _openRejectSheet(AppointmentModel appt) async {
    final reasonCtrl = TextEditingController();
    String buildRejectMsg(String reason) {
      final cleanReason = reason.trim();
      final motivoParte =
          cleanReason.isNotEmpty ? ' Motivo: $cleanReason.' : '';
      return 'Olá ${appt.customerName}, aqui é a ${appt.barberName} da Lorak Barbearia. Infelizmente não consegui aprovar seu agendamento de ${appt.serviceName} no dia ${appt.formattedDateBR} às ${appt.startTime}.$motivoParte Podemos combinar outro horário?';
    }

    final msgCtrl = TextEditingController(text: buildRejectMsg(''));
    bool saving = false;
    bool userEditedMsg = false;

    const quickReasons = [
      'Horário indisponível',
      'Imprevisto pessoal',
      'Precisamos remarcar para outro horário',
    ];

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF121216),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            void syncReason(String value) {
              if (!userEditedMsg) {
                msgCtrl.text = buildRejectMsg(value);
              }
            }

            Future<void> confirmReject(bool openWhatsApp) async {
              setModalState(() => saving = true);
              try {
                await LorakApiService.updateAppointment(
                  appt.id,
                  status: 'rejected',
                  rejectionReason: reasonCtrl.text.trim(),
                );
                if (!ctx.mounted) return;
                Navigator.pop(ctx);
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Agendamento recusado e horário liberado.'),
                  ),
                );
                _load();
                if (openWhatsApp) {
                  await _sendWhatsAppMessage(appt, msgCtrl.text.trim());
                }
              } catch (e) {
                setModalState(() => saving = false);
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(e.toString().replaceFirst('Exception: ', '')),
                    backgroundColor: Colors.redAccent,
                  ),
                );
              }
            }

            return Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                20,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 24,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: Colors.redAccent.withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.cancel_outlined,
                              color: Colors.redAccent),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Negar Agendamento',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 18,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              Text(
                                '${appt.customerName} • ${appt.formattedDateBR} às ${appt.startTime}',
                                style: const TextStyle(
                                    color: Colors.white60, fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: quickReasons.map((r) {
                        return ActionChip(
                          label: Text(r, style: const TextStyle(fontSize: 11)),
                          backgroundColor: const Color(0xFF1A1A20),
                          onPressed: () {
                            reasonCtrl.text = r;
                            syncReason(r);
                          },
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: reasonCtrl,
                      style: const TextStyle(color: Colors.white, fontSize: 14),
                      onChanged: syncReason,
                      decoration: InputDecoration(
                        labelText: 'Motivo (exibido para o cliente)',
                        hintText: 'Ex: Tive um imprevisto nesse horário...',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Mensagem para enviar no WhatsApp (pode editar):',
                      style: TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                          fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: msgCtrl,
                      maxLines: 5,
                      onChanged: (_) => userEditedMsg = true,
                      style: const TextStyle(color: Colors.white, fontSize: 13),
                      decoration: InputDecoration(
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.redAccent,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: saving ? null : () => confirmReject(true),
                      icon: saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                  strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.chat),
                      label: const Text(
                        'Negar e Avisar no WhatsApp',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white70,
                        side: const BorderSide(color: Color(0xFF27272A)),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      onPressed: saving ? null : () => confirmReject(false),
                      child: const Text('Apenas Negar (sem abrir WhatsApp)'),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _reschedule(AppointmentModel appt) async {
    final parts = appt.date.split('-');
    final initialDate = parts.length == 3
        ? DateTime(
            int.parse(parts[0]), int.parse(parts[1]), int.parse(parts[2]))
        : DateTime.now();

    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime.now().subtract(const Duration(days: 1)),
      lastDate: DateTime.now().add(const Duration(days: 90)),
    );
    if (pickedDate == null || !mounted) return;

    final tParts = appt.startTime.split(':');
    final initialTime = tParts.length == 2
        ? TimeOfDay(hour: int.parse(tParts[0]), minute: int.parse(tParts[1]))
        : const TimeOfDay(hour: 10, minute: 0);

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: initialTime,
    );
    if (pickedTime == null || !mounted) return;

    final newDate =
        '${pickedDate.year.toString().padLeft(4, '0')}-${pickedDate.month.toString().padLeft(2, '0')}-${pickedDate.day.toString().padLeft(2, '0')}';
    final newTime =
        '${pickedTime.hour.toString().padLeft(2, '0')}:${pickedTime.minute.toString().padLeft(2, '0')}';

    try {
      await LorakApiService.updateAppointment(
        appt.id,
        date: newDate,
        startTime: newTime,
        status: 'confirmed',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
              'Remarcado e aprovado para $newTime em ${pickedDate.day}/${pickedDate.month}!'),
          backgroundColor: const Color(0xFF10B981),
        ),
      );
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  Future<void> _confirmDelete(AppointmentModel appt) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF141418),
        title: const Text('Excluir agendamento?'),
        content: Text(
            'Remover definitivamente o horário de ${appt.customerName} (${appt.formattedDateBR} às ${appt.startTime})?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Voltar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.redAccent),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Excluir'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await LorakApiService.deleteAppointment(appt.id);
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString()), backgroundColor: Colors.redAccent),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _filtered;

    return Column(
      children: [
        // Barra de filtros com Pendentes em primeiro lugar
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              _chip(
                _pendingCount > 0 ? 'Pendentes ($_pendingCount)' : 'Pendentes',
                'pending',
                highlightBadge: _pendingCount > 0,
              ),
              const SizedBox(width: 8),
              _chip('Próximos', 'upcoming'),
              const SizedBox(width: 8),
              _chip('Hoje', 'today'),
              const SizedBox(width: 8),
              _chip('Todos (${_all.length})', 'all'),
              const SizedBox(width: 8),
              ActionChip(
                avatar: const Icon(Icons.calendar_month, size: 16),
                label: Text(_filter == 'date' && _pickedDate != null
                    ? _pickedDate!.split('-').reversed.join('/')
                    : 'Filtrar dia'),
                backgroundColor: _filter == 'date'
                    ? const Color(0xFFF97316)
                    : const Color(0xFF18181B),
                labelStyle: TextStyle(
                  color: _filter == 'date' ? Colors.black : Colors.white70,
                  fontWeight: FontWeight.w600,
                ),
                onPressed: () async {
                  final d = await showDatePicker(
                    context: context,
                    initialDate: DateTime.now(),
                    firstDate: DateTime.now().subtract(const Duration(days: 60)),
                    lastDate: DateTime.now().add(const Duration(days: 90)),
                  );
                  if (d != null) {
                    setState(() {
                      _pickedDate =
                          '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
                      _filter = 'date';
                    });
                  }
                },
              ),
            ],
          ),
        ),

        Expanded(
          child: RefreshIndicator(
            color: const Color(0xFFF97316),
            onRefresh: _load,
            child: _loading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFFF97316)),
                  )
                : _error != null
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          Icon(Icons.error_outline,
                              color: Colors.redAccent.shade200, size: 42),
                          const SizedBox(height: 12),
                          Text(_error!,
                              textAlign: TextAlign.center,
                              style: const TextStyle(color: Colors.white70)),
                          const SizedBox(height: 16),
                          Center(
                            child: FilledButton(
                              onPressed: _load,
                              child: const Text('Tentar novamente'),
                            ),
                          ),
                        ],
                      )
                    : items.isEmpty
                        ? ListView(
                            padding: const EdgeInsets.all(32),
                            children: [
                              const Icon(Icons.event_available,
                                  color: Colors.white24, size: 54),
                              const SizedBox(height: 12),
                              Text(
                                _filter == 'pending'
                                    ? 'Nenhuma solicitação pendente de aprovação!'
                                    : 'Nenhum agendamento encontrado neste filtro.',
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: Colors.white60),
                              ),
                            ],
                          )
                        : ListView.separated(
                            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                            itemCount: items.length,
                            separatorBuilder: (_, _) =>
                                const SizedBox(height: 12),
                            itemBuilder: (_, idx) => _buildCard(items[idx]),
                          ),
          ),
        ),
      ],
    );
  }

  Widget _chip(String label, String value, {bool highlightBadge = false}) {
    final selected = _filter == value;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      selectedColor: const Color(0xFFF97316),
      backgroundColor: highlightBadge
          ? const Color(0xFFF97316).withValues(alpha: 0.18)
          : const Color(0xFF18181B),
      side: highlightBadge && !selected
          ? const BorderSide(color: Color(0xFFF97316))
          : null,
      labelStyle: TextStyle(
        color: selected
            ? Colors.black
            : highlightBadge
                ? const Color(0xFFFDBA74)
                : Colors.white70,
        fontWeight: FontWeight.w700,
      ),
      onSelected: (_) => setState(() => _filter = value),
    );
  }

  Widget _statusBadge(String status) {
    late final Color bg;
    late final Color fg;
    late final String label;

    switch (status) {
      case 'pending':
        bg = const Color(0xFFF59E0B).withValues(alpha: 0.18);
        fg = const Color(0xFFFCD34D);
        label = 'Aguardando aprovação';
        break;
      case 'confirmed':
        bg = const Color(0xFF10B981).withValues(alpha: 0.15);
        fg = const Color(0xFF34D399);
        label = 'Aprovado';
        break;
      case 'rejected':
        bg = Colors.redAccent.withValues(alpha: 0.15);
        fg = Colors.redAccent.shade100;
        label = 'Recusado';
        break;
      default:
        bg = Colors.white12;
        fg = Colors.white60;
        label = 'Cancelado';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: fg,
        ),
      ),
    );
  }

  Widget _buildCard(AppointmentModel appt) {
    final isPending = appt.status == 'pending';
    final isConfirmed = appt.status == 'confirmed';

    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF121216),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isPending
              ? const Color(0xFFF97316).withValues(alpha: 0.7)
              : isConfirmed
                  ? const Color(0xFF27272A)
                  : Colors.redAccent.withValues(alpha: 0.35),
          width: isPending ? 1.5 : 1,
        ),
      ),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _statusBadge(appt.status),
              const Spacer(),
              Text(
                appt.formattedPrice,
                style: const TextStyle(
                  color: Color(0xFFF97316),
                  fontWeight: FontWeight.bold,
                  fontSize: 15,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            appt.customerName,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 17,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            '${appt.serviceName} • ${appt.barberName}',
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF1A1A20),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                const Icon(Icons.calendar_today,
                    size: 15, color: Color(0xFFF97316)),
                const SizedBox(width: 6),
                Text(appt.formattedDateBR,
                    style: const TextStyle(color: Colors.white, fontSize: 13)),
                const SizedBox(width: 14),
                const Icon(Icons.access_time,
                    size: 15, color: Color(0xFFF97316)),
                const SizedBox(width: 6),
                Text(
                  '${appt.startTime} - ${appt.endTime}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
          if (appt.notes.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Obs: ${appt.notes}',
              style: const TextStyle(
                color: Colors.white60,
                fontStyle: FontStyle.italic,
                fontSize: 12,
              ),
            ),
          ],
          if (appt.rejectionReason.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Motivo: ${appt.rejectionReason}',
              style: TextStyle(
                color: Colors.redAccent.shade100,
                fontSize: 12,
              ),
            ),
          ],

          // Botões grandes de Aprovar / Negar quando estiver pendente
          if (isPending) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF10B981),
                      foregroundColor: Colors.black,
                      padding: const EdgeInsets.symmetric(vertical: 11),
                    ),
                    onPressed: () => _openApproveSheet(appt),
                    icon: const Icon(Icons.check_circle_outline, size: 18),
                    label: const Text(
                      'Aprovar',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: Colors.redAccent,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 11),
                    ),
                    onPressed: () => _openRejectSheet(appt),
                    icon: const Icon(Icons.cancel_outlined, size: 18),
                    label: const Text(
                      'Negar',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ),
              ],
            ),
          ],

          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: () => _sendWhatsAppMessage(
                  appt,
                  'Olá ${appt.customerName}! Aqui é a ${appt.barberName} da Lorak Barbearia sobre seu horário de ${appt.serviceName} (${appt.formattedDateBR} às ${appt.startTime}).',
                ),
                icon: const Icon(Icons.chat, size: 16, color: Color(0xFF25D366)),
                label: Text(appt.formattedPhone,
                    style: const TextStyle(fontSize: 12)),
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Color(0xFF27272A)),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                ),
              ),
              OutlinedButton.icon(
                onPressed: () => _reschedule(appt),
                icon: const Icon(Icons.edit_calendar,
                    size: 16, color: Color(0xFFF97316)),
                label: const Text('Remarcar', style: TextStyle(fontSize: 12)),
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Color(0xFF27272A)),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                ),
              ),
              if (!isPending && isConfirmed)
                OutlinedButton.icon(
                  onPressed: () => _openRejectSheet(appt),
                  icon: const Icon(Icons.cancel_outlined,
                      size: 16, color: Colors.amber),
                  label: const Text('Cancelar', style: TextStyle(fontSize: 12)),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.white,
                    side: const BorderSide(color: Color(0xFF27272A)),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  ),
                ),
              IconButton(
                onPressed: () => _confirmDelete(appt),
                icon: const Icon(Icons.delete_outline,
                    size: 20, color: Colors.redAccent),
                tooltip: 'Excluir',
              ),
            ],
          ),
        ],
      ),
    );
  }
}
