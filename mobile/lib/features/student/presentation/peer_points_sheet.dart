import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'student_controller.dart';
import '../../../core/theme/app_theme.dart';

class PeerPointsSheet extends ConsumerStatefulWidget {
  final int currentStudentId;
  final int halaqaId;

  const PeerPointsSheet({
    super.key,
    required this.currentStudentId,
    required this.halaqaId,
  });

  @override
  ConsumerState<PeerPointsSheet> createState() => _PeerPointsSheetState();
}

class _PeerPointsSheetState extends ConsumerState<PeerPointsSheet> {
  final _formKey = GlobalKey<FormState>();
  
  int? _targetStudentId;
  int _amount = 5;
  String _category = 'BEHAVIOR'; // BEHAVIOR, MEMORIZATION, REVISION, OTHER
  final _reasonController = TextEditingController();

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || _targetStudentId == null) {
      return;
    }

    final success = await ref.read(peerPointsControllerProvider.notifier).sendPoints(
      targetStudentId: _targetStudentId!,
      amount: _amount,
      reason: _reasonController.text.trim(),
      category: _category,
      currentStudentId: widget.currentStudentId,
    );

    if (success && mounted) {
      HapticFeedback.successImpact();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('تم إرسال النقاط بنجاح لزميلك! 🎉'),
          backgroundColor: AppColors.success,
        ),
      );
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final classmatesAsync = ref.watch(halaqaClassmatesProvider(widget.halaqaId));
    final controllerState = ref.watch(peerPointsControllerProvider);
    final isLoading = controllerState.isLoading;

    // Listen to controller errors
    ref.listen<AsyncValue<void>>(peerPointsControllerProvider, (_, next) {
      next.whenOrNull(
        error: (error, _) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(error.toString()),
              backgroundColor: AppColors.danger,
            ),
          );
        },
      );
    });

    return Container(
      decoration: BoxDecoration(
        color: Theme.of(context).scaffoldBackgroundColor,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Top notch bar
                Center(
                  child: Container(
                    width: 50,
                    height: 5,
                    decoration: BoxDecoration(
                      color: Colors.grey.withAlpha(50),
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'إهداء نقاط لزميل في الحلقة',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 20),

                // Classmate selector list
                const Text(
                  'اختر الزميل المهدى إليه:',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: AppColors.textMuted),
                ),
                const SizedBox(height: 8),
                classmatesAsync.when(
                  data: (students) {
                    // Exclude the current student from classmates list (cannot send points to yourself!)
                    final classmates = students.where((s) => s.id != widget.currentStudentId).toList();
                    
                    if (classmates.isEmpty) {
                      return const Padding(
                        padding: EdgeInsets.all(12.0),
                        child: Text(
                          'لا يوجد زملاء آخرين مسجلين في حلقتك.',
                          style: TextStyle(color: AppColors.textMuted, fontStyle: FontStyle.italic),
                        ),
                      );
                    }

                    return DropdownButtonFormField<int>(
                      value: _targetStudentId,
                      hint: const Text('اختر زميل من القائمة'),
                      decoration: const InputDecoration(
                        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      ),
                      items: classmates.map((student) {
                        return DropdownMenuItem<int>(
                          value: student.id,
                          child: Text(student.name),
                        );
                      }).toList(),
                      onChanged: (val) {
                        setState(() {
                          _targetStudentId = val;
                        });
                      },
                      validator: (value) => value == null ? 'يرجى اختيار الزميل' : null,
                    );
                  },
                  loading: () => const Center(child: CircularProgressIndicator()),
                  error: (err, _) => Text('فشل تحميل الزملاء: $err', style: const TextStyle(color: AppColors.danger)),
                ),
                const SizedBox(height: 16),

                // Amount Selection Chips
                const Text(
                  'النقاط المهدية:',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: AppColors.textMuted),
                ),
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [1, 5, 10, 20].map((amount) {
                    final isSelected = _amount == amount;
                    return Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4.0),
                        child: ChoiceChip(
                          label: Text(
                            '$amount $amount', // formatting handled by UI
                            style: TextStyle(
                              color: isSelected ? Colors.white : AppColors.textDark,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          labelPadding: const EdgeInsets.symmetric(horizontal: 4),
                          selected: isSelected,
                          selectedColor: AppColors.primary,
                          backgroundColor: Colors.grey.withAlpha(20),
                          onSelected: (selected) {
                            if (selected) {
                              HapticFeedback.selectionClick();
                              setState(() {
                                _amount = amount;
                              });
                            }
                          },
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 16),

                // Category selector
                const Text(
                  'الفئة أو المناسبة:',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: AppColors.textMuted),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  value: _category,
                  decoration: const InputDecoration(
                    contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'BEHAVIOR', child: Text('سلوك وأخلاق حسنة 🤝')),
                    DropdownMenuItem(value: 'MEMORIZATION', child: Text('سرعة ومثابرة في الحفظ 🚀')),
                    DropdownMenuItem(value: 'REVISION', child: Text('دقة وإتقان المراجعة 🎯')),
                    DropdownMenuItem(value: 'OTHER', child: Text('مساعدة ودعم أقران 👥')),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      setState(() {
                        _category = val;
                      });
                    }
                  },
                ),
                const SizedBox(height: 16),

                // Text reason field
                const Text(
                  'رسالة الإهداء (السبب):',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: AppColors.textMuted),
                ),
                const SizedBox(height: 8),
                TextFormField(
                  controller: _reasonController,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    hintText: 'اكتب كلمة طيبة لزميلك أو سبب إهدائه النقاط...',
                    contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                  validator: (value) {
                    if (value == null || value.trim().isEmpty) {
                      return 'يرجى إدخال سبب الإهداء';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 24),

                // Submit button
                ElevatedButton(
                  onPressed: isLoading ? null : _submit,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    minimumSize: const Size(double.infinity, 54),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  ),
                  child: isLoading
                      ? const SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                        )
                      : const Text('إرسال النقاط الآن', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
