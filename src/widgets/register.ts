import { registerWidgetConfigurationScreen, registerWidgetTaskHandler } from 'react-native-android-widget';

import { ConfigureWidget } from './configure';
import { handleWidgetTask } from './handler';

registerWidgetTaskHandler(handleWidgetTask);
registerWidgetConfigurationScreen(ConfigureWidget);
