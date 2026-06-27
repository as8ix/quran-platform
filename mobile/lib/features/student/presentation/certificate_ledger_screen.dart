import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'student_controller.dart';
import '../../../core/theme/app_theme.dart';

class CertificateLedgerScreen extends ConsumerWidget {
  final int studentId;

  const CertificateLedgerScreen({
    super.key,
    required this.studentId,
  });

  Future<void> _viewCertificate(BuildContext context, String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      HapticFeedback.lightImpact();
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر فتح رابط الشهادة.')),
        );
      }
    }
  }

  void _shareCertificate(String url, String title) {
    HapticFeedback.lightImpact();
    Share.share('مبارك الاجتياز! يمكنك الاطلاع على شهادة الحفظ ($title) من خلال الرابط التالي:\n$url');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final certificatesAsync = ref.watch(studentCertificatesProvider(studentId));

    return Scaffold(
      appBar: AppBar(
        title: const Text('شهادات خيريكم وإنجازاتي'),
      ),
      body: Directionality(
        textDirection: TextDirection.rtl,
        child: RefreshIndicator(
          onRefresh: () async {
            HapticFeedback.lightImpact();
            ref.invalidate(studentCertificatesProvider(studentId));
          },
          child: certificatesAsync.when(
            data: (certificates) {
              if (certificates.isEmpty) {
                return _buildEmptyState();
              }
              return ListView.separated(
                padding: const EdgeInsets.all(20),
                itemCount: certificates.length,
                separatorBuilder: (_, __) => const SizedBox(height: 16),
                itemBuilder: (context, index) {
                  return _buildCertificateCard(context, certificates[index]);
                },
              );
            },
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (err, _) => Center(
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Text('فشل تحميل الشهادات: $err', style: const TextStyle(color: AppColors.danger)),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildCertificateCard(BuildContext context, certificate) {
    final titleStr = certificate.title ?? 'شهادة اجتياز الفرع رقم ${certificate.branchNumber}';
    final parsedDate = DateTime.tryParse(certificate.examDate);
    final formattedDate = parsedDate != null 
        ? '${parsedDate.year}/${parsedDate.month}/${parsedDate.day}' 
        : certificate.examDate;

    // Decide grade badge color based on percentage
    Color gradeColor = AppColors.success;
    String gradeLabel = 'ممتاز';
    
    if (certificate.grade < 70) {
      gradeColor = AppColors.danger;
      gradeLabel = 'مقبول';
    } else if (certificate.grade < 85) {
      gradeColor = AppColors.warning;
      gradeLabel = 'جيد جداً';
    }

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(color: Colors.grey.withAlpha(20), width: 1.5),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Row: Title & Grade
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    titleStr,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: gradeColor.withAlpha(25),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    '${certificate.grade}% ($gradeLabel)',
                    style: TextStyle(
                      color: gradeColor,
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            // Metadata info
            _buildInfoRow(Icons.calendar_today_rounded, 'تاريخ الاختبار: $formattedDate'),
            const SizedBox(height: 6),
            _buildInfoRow(Icons.account_balance_rounded, 'نوع الاختبار: ${certificate.examType}'),
            if (certificate.teacher != null) ...[
              const SizedBox(height: 6),
              _buildInfoRow(Icons.person_outline_rounded, 'بإشراف المعلم: ${certificate.teacher!.name}'),
            ],
            const Divider(height: 32),

            // Actions row (Open, Share)
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () => _viewCertificate(context, certificate.fileUrl),
                    icon: const Icon(Icons.picture_as_pdf_rounded, color: Colors.white, size: 18),
                    label: const Text('عرض الشهادة (PDF)', style: TextStyle(fontSize: 13, color: Colors.white)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF2563EB), // Blue
                      minimumSize: const Size(0, 48),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                IconButton(
                  onPressed: () => _shareCertificate(certificate.fileUrl, titleStr),
                  icon: const Icon(Icons.share_rounded, color: AppColors.primary),
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.primary.withAlpha(20),
                    padding: const EdgeInsets.all(12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoRow(IconData icon, String text) {
    return Row(
      children: [
        Icon(icon, size: 16, color: AppColors.textMuted),
        const SizedBox(width: 8),
        Text(
          text,
          style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
        ),
      ],
    );
  }

  Widget _buildEmptyState() {
    return const Center(
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: 40.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text('🏆', style: TextStyle(fontSize: 64)),
            SizedBox(height: 16),
            Text(
              'لا توجد شهادات مسجلة بعد',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            SizedBox(height: 8),
            Text(
              'بمجرد اجتيازك لاختبارات أجزاء الجمعية وإدخال المعلم لشهادتك، ستظهر تفاصيلها ورابط تحميلها هنا.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: AppColors.textMuted),
            ),
          ],
        ),
      ),
    );
  }
}
