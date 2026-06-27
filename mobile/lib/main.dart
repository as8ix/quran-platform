import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/database/local_storage.dart';
import 'core/providers/core_providers.dart';
import 'core/theme/app_theme.dart';

void main() async {
  // Ensure Flutter engine is initialized before calling native modules
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize the local cache and database storage engine (Hive/Keychain)
  final localStorage = LocalStorage();
  await localStorage.init();

  runApp(
    ProviderScope(
      overrides: [
        // Inject the initialized local storage instance into the Riverpod container
        localStorageProvider.overrideWithValue(localStorage),
      ],
      child: const MyApp(),
    ),
  );
}

class MyApp extends ConsumerWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final appRouter = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: 'مُعِين',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.system, // Dynamically toggle light/dark based on OS
      routerConfig: appRouter.router,
      locale: const Locale('ar', 'SA'), // Force default RTL Arabic environment
    );
  }
}
