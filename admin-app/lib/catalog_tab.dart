import 'package:flutter/material.dart';
import 'api_service.dart';

class CatalogTab extends StatefulWidget {
  const CatalogTab({super.key});

  @override
  State<CatalogTab> createState() => _CatalogTabState();
}

class _CatalogTabState extends State<CatalogTab> {
  List<ServiceItemModel> _services = [];
  List<BarberModel> _barbers = [];
  bool _loading = true;
  bool _saving = false;
  String? _error;
  int _section = 0; // 0 = Serviços, 1 = Barbeiros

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
      final cat = await LorakApiService.fetchCatalog();
      if (!mounted) return;
      setState(() {
        _services = cat.services;
        _barbers = cat.barbers;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _persist({
    List<ServiceItemModel>? services,
    List<BarberModel>? barbers,
    String? successMsg,
  }) async {
    setState(() => _saving = true);
    try {
      final saved = await LorakApiService.saveCatalog(
        services: services,
        barbers: barbers,
      );
      if (!mounted) return;
      setState(() {
        _services = saved.services;
        _barbers = saved.barbers;
      });
      if (successMsg != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(successMsg),
            backgroundColor: const Color(0xFF10B981),
          ),
        );
      }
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

  Future<void> _openServiceModal({ServiceItemModel? existing, int? index}) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final descCtrl = TextEditingController(text: existing?.description ?? '');
    final priceCtrl = TextEditingController(
      text: existing != null
          ? (existing.priceCents / 100).toStringAsFixed(2).replaceAll('.', ',')
          : '',
    );
    final durationCtrl = TextEditingController(
      text: (existing?.durationMinutes ?? 30).toString(),
    );
    bool popular = existing?.popular ?? false;
    String? formError;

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
                    Text(
                      existing == null ? 'Novo Serviço' : 'Editar Serviço',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: nameCtrl,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Nome do serviço *',
                        hintText: 'Ex: Corte Clássico / Fade',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: priceCtrl,
                            keyboardType: const TextInputType.numberWithOptions(
                                decimal: true),
                            style: const TextStyle(color: Colors.white),
                            decoration: InputDecoration(
                              labelText: 'Preço (R\$)',
                              hintText: '45,00',
                              filled: true,
                              fillColor: const Color(0xFF1A1A20),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: TextField(
                            controller: durationCtrl,
                            keyboardType: TextInputType.number,
                            style: const TextStyle(color: Colors.white),
                            decoration: InputDecoration(
                              labelText: 'Duração (min) *',
                              hintText: '30',
                              filled: true,
                              fillColor: const Color(0xFF1A1A20),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: descCtrl,
                      maxLines: 2,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Descrição (opcional)',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Destacar como "Popular"',
                          style: TextStyle(color: Colors.white70, fontSize: 14)),
                      activeThumbColor: const Color(0xFFF97316),
                      value: popular,
                      onChanged: (v) => setModalState(() => popular = v),
                    ),
                    if (formError != null) ...[
                      Text(formError!,
                          style: const TextStyle(
                              color: Colors.redAccent, fontSize: 12)),
                      const SizedBox(height: 8),
                    ],
                    const SizedBox(height: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFFF97316),
                        foregroundColor: Colors.black,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: () {
                        final name = nameCtrl.text.trim();
                        if (name.isEmpty) {
                          setModalState(() =>
                              formError = 'Informe o nome do serviço.');
                          return;
                        }
                        final duration =
                            int.tryParse(durationCtrl.text.trim()) ?? 30;
                        final priceClean = priceCtrl.text
                            .trim()
                            .replaceAll('R\$', '')
                            .replaceAll(' ', '')
                            .replaceAll(',', '.');
                        final priceReais = double.tryParse(priceClean) ?? 0.0;
                        final priceCents = (priceReais * 100).round();

                        final item = ServiceItemModel(
                          id: existing?.id ?? '',
                          name: name,
                          description: descCtrl.text.trim(),
                          durationMinutes: duration.clamp(5, 360),
                          priceCents: priceCents < 0 ? 0 : priceCents,
                          popular: popular,
                        );

                        final nextList = List<ServiceItemModel>.from(_services);
                        if (index != null) {
                          nextList[index] = item;
                        } else {
                          nextList.add(item);
                        }
                        Navigator.pop(ctx);
                        _persist(
                          services: nextList,
                          successMsg: existing == null
                              ? 'Serviço adicionado ao site!'
                              : 'Serviço atualizado no site!',
                        );
                      },
                      child: const Text(
                        'Salvar Serviço',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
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

  Future<void> _openBarberModal({BarberModel? existing, int? index}) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final roleCtrl =
        TextEditingController(text: existing?.role ?? 'Master Barber');
    final bioCtrl = TextEditingController(text: existing?.bio ?? '');
    bool active = existing?.active ?? true;
    String? formError;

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
                    Text(
                      existing == null
                          ? 'Novo Profissional'
                          : 'Editar Profissional',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: nameCtrl,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Nome *',
                        hintText: 'Ex: Karol',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: roleCtrl,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Especialidade / Cargo',
                        hintText: 'Ex: Master Barber',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: bioCtrl,
                      maxLines: 2,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Descrição (opcional)',
                        filled: true,
                        fillColor: const Color(0xFF1A1A20),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Ativo para agendamentos no site',
                          style: TextStyle(color: Colors.white70, fontSize: 14)),
                      activeThumbColor: const Color(0xFFF97316),
                      value: active,
                      onChanged: (v) => setModalState(() => active = v),
                    ),
                    if (formError != null) ...[
                      Text(formError!,
                          style: const TextStyle(
                              color: Colors.redAccent, fontSize: 12)),
                      const SizedBox(height: 8),
                    ],
                    const SizedBox(height: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFFF97316),
                        foregroundColor: Colors.black,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: () {
                        final name = nameCtrl.text.trim();
                        if (name.isEmpty) {
                          setModalState(
                              () => formError = 'Informe o nome do profissional.');
                          return;
                        }

                        final item = BarberModel(
                          id: existing?.id ?? '',
                          name: name,
                          role: roleCtrl.text.trim().isEmpty
                              ? 'Barbeiro(a)'
                              : roleCtrl.text.trim(),
                          bio: bioCtrl.text.trim(),
                          active: active,
                        );

                        final nextList = List<BarberModel>.from(_barbers);
                        if (index != null) {
                          nextList[index] = item;
                        } else {
                          nextList.add(item);
                        }
                        Navigator.pop(ctx);
                        _persist(
                          barbers: nextList,
                          successMsg: existing == null
                              ? 'Profissional adicionado ao site!'
                              : 'Profissional atualizado no site!',
                        );
                      },
                      child: const Text(
                        'Salvar Profissional',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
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

  Future<void> _deleteService(int index) async {
    final s = _services[index];
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF141418),
        title: const Text('Remover serviço?'),
        content: Text('Excluir "${s.name}" do site?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancelar')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.redAccent),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Remover'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final next = List<ServiceItemModel>.from(_services)..removeAt(index);
    await _persist(services: next, successMsg: 'Serviço removido do site.');
  }

  Future<void> _deleteBarber(int index) async {
    final b = _barbers[index];
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF141418),
        title: const Text('Remover profissional?'),
        content: Text('Excluir "${b.name}" do site?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancelar')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.redAccent),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Remover'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final next = List<BarberModel>.from(_barbers)..removeAt(index);
    await _persist(barbers: next, successMsg: 'Profissional removido do site.');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: const Color(0xFFF97316),
        foregroundColor: Colors.black,
        onPressed: _saving
            ? null
            : () {
                if (_section == 0) {
                  _openServiceModal();
                } else {
                  _openBarberModal();
                }
              },
        icon: const Icon(Icons.add),
        label: Text(
          _section == 0 ? 'Novo Serviço' : 'Novo Barbeiro',
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: ChoiceChip(
                    label: Center(child: Text('Serviços (${_services.length})')),
                    selected: _section == 0,
                    selectedColor: const Color(0xFFF97316),
                    backgroundColor: const Color(0xFF18181B),
                    labelStyle: TextStyle(
                      color: _section == 0 ? Colors.black : Colors.white70,
                      fontWeight: FontWeight.bold,
                    ),
                    onSelected: (_) => setState(() => _section = 0),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ChoiceChip(
                    label: Center(child: Text('Barbeiros (${_barbers.length})')),
                    selected: _section == 1,
                    selectedColor: const Color(0xFFF97316),
                    backgroundColor: const Color(0xFF18181B),
                    labelStyle: TextStyle(
                      color: _section == 1 ? Colors.black : Colors.white70,
                      fontWeight: FontWeight.bold,
                    ),
                    onSelected: (_) => setState(() => _section = 1),
                  ),
                ),
              ],
            ),
          ),
          if (_saving)
            const LinearProgressIndicator(
              color: Color(0xFFF97316),
              backgroundColor: Colors.transparent,
            ),
          Expanded(
            child: RefreshIndicator(
              color: const Color(0xFFF97316),
              onRefresh: _load,
              child: _loading
                  ? const Center(
                      child:
                          CircularProgressIndicator(color: Color(0xFFF97316)),
                    )
                  : _error != null
                      ? ListView(
                          padding: const EdgeInsets.all(24),
                          children: [
                            Text(_error!,
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: Colors.redAccent)),
                            const SizedBox(height: 12),
                            Center(
                              child: FilledButton(
                                onPressed: _load,
                                child: const Text('Tentar novamente'),
                              ),
                            ),
                          ],
                        )
                      : _section == 0
                          ? _buildServicesList()
                          : _buildBarbersList(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildServicesList() {
    if (_services.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(32),
        children: const [
          Icon(Icons.content_cut, color: Colors.white24, size: 52),
          SizedBox(height: 12),
          Text(
            'Nenhum serviço cadastrado.\nA seção de serviços fica oculta no agendamento até você cadastrar algum.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.white60),
          ),
        ],
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
      itemCount: _services.length,
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final s = _services[idx];
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF121216),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF27272A)),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            s.name,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
                            ),
                          ),
                        ),
                        if (s.popular) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF97316)
                                  .withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Text(
                              'Popular',
                              style: TextStyle(
                                color: Color(0xFFFDBA74),
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${s.formattedPrice} • ${s.durationMinutes} min',
                      style: const TextStyle(
                        color: Color(0xFFF97316),
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                    if (s.description.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        s.description,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.white54, fontSize: 12),
                      ),
                    ],
                  ],
                ),
              ),
              IconButton(
                onPressed: () => _openServiceModal(existing: s, index: idx),
                icon: const Icon(Icons.edit_outlined, color: Colors.white70),
              ),
              IconButton(
                onPressed: () => _deleteService(idx),
                icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildBarbersList() {
    if (_barbers.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(32),
        children: const [
          Icon(Icons.person_outline, color: Colors.white24, size: 52),
          SizedBox(height: 12),
          Text(
            'Nenhum barbeiro cadastrado.\nA seção de profissional fica oculta no agendamento até você cadastrar alguém.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.white60),
          ),
        ],
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
      itemCount: _barbers.length,
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final b = _barbers[idx];
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF121216),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: b.active
                  ? const Color(0xFF27272A)
                  : Colors.white12,
            ),
          ),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor:
                    b.active ? const Color(0xFFF97316) : Colors.white12,
                foregroundColor: b.active ? Colors.black : Colors.white54,
                child: Text(
                  b.name.isNotEmpty ? b.name[0].toUpperCase() : '?',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      b.name,
                      style: TextStyle(
                        color: b.active ? Colors.white : Colors.white54,
                        fontWeight: FontWeight.bold,
                        fontSize: 15,
                      ),
                    ),
                    Text(
                      b.active ? b.role : '${b.role} (Inativo)',
                      style: TextStyle(
                        color: b.active
                            ? const Color(0xFFF97316)
                            : Colors.white38,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => _openBarberModal(existing: b, index: idx),
                icon: const Icon(Icons.edit_outlined, color: Colors.white70),
              ),
              IconButton(
                onPressed: () => _deleteBarber(idx),
                icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
              ),
            ],
          ),
        );
      },
    );
  }
}
