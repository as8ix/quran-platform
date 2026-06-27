import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'student_controller.dart';
import '../../auth/presentation/auth_controller.dart';
import '../../../core/theme/app_theme.dart';
import 'peer_points_sheet.dart';

class StudentDashboardScreen extends ConsumerWidget {
  const StudentDashboardScreen({super.key});

  Future<void> _launchMeeting(BuildContext context, String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      HapticFeedback.mediumImpact();
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('تعذر فتح رابط الاجتماع الافتراضي.'),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authUser = ref.watch(authStateProvider).value;
    if (authUser == null) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final profileAsync = ref.watch(studentProfileProvider(authUser.id));
    final sessionsAsync = ref.watch(studentSessionsProvider(authUser.id));

    return Scaffold(
      appBar: AppBar(
        title: const Text('لوحة تحكم الطالب'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout_rounded),
            tooltip: 'تسجيل الخروج',
            onPressed: () async {
              HapticFeedback.mediumImpact();
              await ref.read(authStateProvider.notifier).logout();
              if (context.mounted) context.go('/login');
            },
          ),
        ],
      ),
      body: Directionality(
        textDirection: TextDirection.rtl,
        child: RefreshIndicator(
          onRefresh: () async {
            HapticFeedback.lightImpact();
            ref.invalidate(studentProfileProvider(authUser.id));
            ref.invalidate(studentSessionsProvider(authUser.id));
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Welcome and Greeter Card
                profileAsync.when(
                  data: (student) => _buildWelcomeHeader(student),
                  loading: () => _buildHeaderSkeleton(),
                  error: (err, _) => Center(child: Text('خطأ: $err')),
                ),
                const SizedBox(height: 24),

                // Interactive Widgets Grid (Points, Meeting, Certificates)
                profileAsync.when(
                  data: (student) => _buildQuickStats(context, student),
                  loading: () => const SizedBox(),
                  error: (err, _) => const SizedBox(),
                ),
                const SizedBox(height: 28),

                // Recent Recitations Title
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'آخر التسميعات والمراجعات',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        HapticFeedback.lightImpact();
                        // Refresh history
                        ref.invalidate(studentSessionsProvider(authUser.id));
                      },
                      child: const Text('تحديث'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                // Recitations History List
                sessionsAsync.when(
                  data: (sessions) {
                    if (sessions.isEmpty) {
                      return _buildEmptyHistoryCard();
                    }
                    return ListView.separated(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: sessions.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 12),
                      itemBuilder: (context, index) {
                        return _buildSessionCard(sessions[index]);
                      },
                    );
                  },
                  loading: () => _buildListSkeleton(),
                  error: (err, _) => Card(
                    color: AppColors.danger.withAlpha(20),
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Text('فشل تحميل سجل التسميع: $err', style: const TextStyle(color: AppColors.danger)),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // Welcome Header Card (Renders Ring Progress)
  Widget _buildWelcomeHeader(student) {
    final progressPercentage = (student.juzCount / 30.0 * 100).toStringAsFixed(1);
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF0F172A), // Slate-900
            Color(0xFF1E293B), // Slate-800
          ],
        ),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(25),
            blurRadius: 15,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Row(
        children: [
          // Left side: Ring progress
          Stack(
            alignment: Alignment.center,
            children: [
              SizedBox(
                width: 90,
                height: 90,
                child: CircularProgressIndicator(
                  value: student.juzCount / 30.0,
                  strokeWidth: 8,
                  backgroundColor: Colors.white.withAlpha(20),
                  valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF10B981)), // Green accent
                ),
              ),
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${student.juzCount}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const Text(
                    'جزء',
                    style: TextStyle(
                      color: Color(0xFF94A3B8),
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(width: 20),

          // Right side: Profile Greetings
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'مرحباً بك، ${student.name} 👋',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white.withAlpha(20),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    'تم حفظ $progressPercentage% من القرآن الكريم',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (student.halaqa != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    'الحلقة: ${student.halaqa!.name}',
                    style: const TextStyle(
                      color: Color(0xFF94A3B8),
                      fontSize: 13,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  // Quick Action widgets Grid (Points details, Virtual Meeting, certificates button)
  Widget _buildQuickStats(BuildContext context, student) {
    final double cardWidth = (MediaQuery.of(context).size.width - 52) / 2;
    
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            // Points Ledger Card
            Container(
              width: cardWidth,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.grey.withAlpha(25)),
              ),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('⭐', style: TextStyle(fontSize: 22)),
                      SizedBox(width: 8),
                      Text(
                        'إجمالي النقاط',
                        style: TextStyle(
                          fontSize: 12,
                          color: AppColors.textMuted,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  SizedBox(height: 12),
                  // Render a simulated or fetched points ledger count (can query aggregate endpoint)
                  // For now, let's display points from user model points relation or standard value
                  Text(
                    'مفعل ونشط',
                    style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w900,
                      color: AppColors.primary,
                    ),
                  ),
                ],
              ),
            ),

            // Certificates Action Card
            GestureDetector(
              onTap: () {
                HapticFeedback.lightImpact();
                context.push('/student/certificates', extra: student.id);
              },
              child: Container(
                width: cardWidth,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Theme.of(context).cardColor,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.grey.withAlpha(25)),
                ),
                child: const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text('🎓', style: TextStyle(fontSize: 22)),
                        SizedBox(width: 8),
                        Text(
                          'الشهادات والتقديرات',
                          style: TextStyle(
                            fontSize: 12,
                            color: AppColors.textMuted,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 12),
                    Row(
                      children: [
                        Text(
                          'عرض الكل',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                            color: Colors.blue,
                          ),
                        ),
                        Icon(Icons.chevron_left_rounded, color: Colors.blue, size: 20),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        
        // Virtual Halaqa Alert/Action Block
        if (student.halaqa != null && student.halaqa!.meetingLink != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: student.halaqa!.meetingIsActive 
                  ? AppColors.primary.withAlpha(20) 
                  : Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: student.halaqa!.meetingIsActive 
                    ? AppColors.primary.withAlpha(100) 
                    : Colors.grey.withAlpha(25),
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          if (student.halaqa!.meetingIsActive) ...[
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                color: Colors.red,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 6),
                          ],
                          Text(
                            student.halaqa!.meetingIsActive 
                                ? 'الحلقة الافتراضية نشطة الآن!' 
                                : 'الحلقة الافتراضية (رابط الاجتماع)',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                              color: student.halaqa!.meetingIsActive 
                                  ? AppColors.primaryDark 
                                  : AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        student.halaqa!.meetingIsActive 
                            ? 'انقر للانضمام للمعلم وزملاء الحلقة في البث المباشر.' 
                            : 'لم يبدأ المعلم البث المباشر للاجتماع بعد.',
                        style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                ElevatedButton(
                  onPressed: student.halaqa!.meetingIsActive 
                      ? () => _launchMeeting(context, student.halaqa!.meetingLink!) 
                      : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF2563EB), // Blue button
                    minimumSize: const Size(90, 42),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: const Text('انضمام', style: TextStyle(fontSize: 13, color: Colors.white)),
                ),
              ],
            ),
          ),
        ],

        // Peer point delegation button if allowed
        if (student.canAwardPoints && student.halaqa != null) ...[
          const SizedBox(height: 12),
          ElevatedButton.icon(
            onPressed: () {
              HapticFeedback.mediumImpact();
              showModalBottomSheet(
                context: context,
                isScrollControlled: true,
                backgroundColor: Colors.transparent,
                builder: (context) => PeerPointsSheet(
                  currentStudentId: student.id,
                  halaqaId: student.halaqaId!,
                ),
              );
            },
            icon: const Icon(Icons.stars_rounded, color: Colors.white),
            label: const Text('إهداء نقاط لزميل في الحلقة'),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF10B981), // Green
              minimumSize: const Size(double.infinity, 54),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            ),
          ),
        ],
      ],
    );
  }

  // Dynamic Session Detail Card Builder
  Widget _buildSessionCard(SessionModel session) {
    final parsedDate = DateTime.tryParse(session.date);
    final formattedDate = parsedDate != null 
        ? '${parsedDate.year}/${parsedDate.month}/${parsedDate.day}' 
        : session.date;

    final isHifz = session.hifzSurah != null;
    final isMurajaah = session.murajaahFromSurah != null;
    final isMinorMurajaah = session.minorMurajaahFromSurah != null;

    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header: Date & Evaluator
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  formattedDate,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (session.teacher != null)
                  Text(
                    'المعلم: ${session.teacher!.name}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
              ],
            ),
            const Divider(height: 20),

            // Content: Hifz section
            if (isHifz) ...[
              _buildRecitationItem(
                title: 'الحفظ الجديد',
                surah: session.hifzSurah!,
                fromPage: session.hifzFromPage,
                toPage: session.hifzToPage,
                fromAyah: session.hifzFromAyah,
                toAyah: session.hifzToAyah,
                errors: session.errorsCount,
                alerts: session.alertsCount,
                cleanPages: session.cleanPagesCount,
                isGoalAchieved: session.isGoalAchieved,
                isExtra: session.isExtraToday,
              ),
            ],

            // Content: Murajaah (Major) section
            if (isMurajaah) ...[
              if (isHifz) const SizedBox(height: 16),
              _buildRecitationItem(
                title: 'المراجعة الكبرى',
                surah: '${session.murajaahFromSurah} ◄ ${session.murajaahToSurah}',
                fromAyah: session.murajaahFromAyah,
                toAyah: session.murajaahToAyah,
                isGoalAchieved: null, // quality rating handled globally or via notes
              ),
            ],

            // Content: Murajaah (Minor) section
            if (isMinorMurajaah) ...[
              if (isHifz || isMurajaah) const SizedBox(height: 16),
              _buildRecitationItem(
                title: 'المراجعة الصغرى (التكرار)',
                surah: '${session.minorMurajaahFromSurah} ◄ ${session.minorMurajaahToSurah}',
                fromAyah: session.minorMurajaahFromAyah,
                toAyah: session.minorMurajaahToAyah,
                errors: session.minorErrorsCount,
                alerts: session.minorAlertsCount,
                cleanPages: session.minorCleanPagesCount,
                isGoalAchieved: null,
              ),
            ],

            // Bottom notes
            if (session.notes != null && session.notes!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.grey.withAlpha(12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  'ملاحظة المعلم: "${session.notes}"',
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.textMuted,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  // Recitation details helper
  Widget _buildRecitationItem({
    required String title,
    required String surah,
    int? fromPage,
    int? toPage,
    int? fromAyah,
    int? toAyah,
    int? errors,
    int? alerts,
    double? cleanPages,
    bool? isGoalAchieved,
    bool isExtra = false,
  }) {
    String rangeText = '';
    if (fromPage != null && toPage != null) {
      rangeText += 'من صفحة $fromPage إلى $toPage';
    }
    if (fromAyah != null && toAyah != null) {
      if (rangeText.isNotEmpty) rangeText += ' | ';
      rangeText += 'الآيات: $fromAyah - $toAyah';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(
              title,
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.primary,
                fontWeight: FontWeight.w900,
              ),
            ),
            if (isGoalAchieved == true) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.green.withAlpha(30),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Text(
                  isExtra ? 'إنجاز إضافي! ⭐' : 'تم الإنجاز ✓',
                  style: const TextStyle(color: Colors.green, fontSize: 10, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ],
        ),
        const SizedBox(height: 4),
        Text(
          'سورة: $surah',
          style: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.bold,
          ),
        ),
        if (rangeText.isNotEmpty) ...[
          const SizedBox(height: 2),
          Text(
            rangeText,
            style: const TextStyle(
              fontSize: 12,
              color: AppColors.textMuted,
            ),
          ),
        ],
        // Quality indicators
        if (errors != null || alerts != null || cleanPages != null) ...[
          const SizedBox(height: 8),
          Row(
            children: [
              if (errors != null) ...[
                _buildIndicatorChip('خطأ 🔴', errors),
                const SizedBox(width: 8),
              ],
              if (alerts != null) ...[
                _buildIndicatorChip('تنبيه 🟡', alerts),
                const SizedBox(width: 8),
              ],
              if (cleanPages != null)
                _buildIndicatorChip('صفحات متقنة 🟢', cleanPages.toInt()),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildIndicatorChip(String label, int value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.grey.withAlpha(15),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        '$label: $value',
        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
      ),
    );
  }

  // Skeletons / Fallbacks
  Widget _buildHeaderSkeleton() {
    return Container(
      height: 120,
      decoration: BoxDecoration(
        color: Colors.grey.withAlpha(20),
        borderRadius: BorderRadius.circular(24),
      ),
    );
  }

  Widget _buildListSkeleton() {
    return Column(
      children: List.generate(
        3,
        (index) => Container(
          height: 140,
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            color: Colors.grey.withAlpha(15),
            borderRadius: BorderRadius.circular(20),
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyHistoryCard() {
    return const Card(
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: 36, horizontal: 24),
        child: Center(
          child: Column(
            children: [
              Text('📖', style: TextStyle(fontSize: 48)),
              SizedBox(height: 12),
              Text(
                'سجل التسميع فارغ',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              SizedBox(height: 4),
              Text(
                'ستظهر هنا تفاصيل حفظك ومراجعتك بمجرد تسجيل المعلم لها.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
