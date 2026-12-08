const { withAppBuildGradle, createRunOncePlugin } = require('expo/config-plugins');
const block = `
// @dailycards-widget-desugaring
android { compileOptions { coreLibraryDesugaringEnabled true } }
dependencies { coreLibraryDesugaring('com.android.tools:desugar_jdk_libs:2.1.5') }
// @end-dailycards-widget-desugaring
`;
function withDailyCardsWidget(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') throw new Error('Daily Cards widget requires the standard Expo Groovy Android template');
    const previous = mod.modResults.contents.replace(/\n\/\/ @dailycards-widget-desugaring[\s\S]*?\/\/ @end-dailycards-widget-desugaring\n/g, '\n');
    mod.modResults.contents = previous + block;
    return mod;
  });
}
module.exports = createRunOncePlugin(withDailyCardsWidget, 'daily-cards-widget', '1.0.0');
