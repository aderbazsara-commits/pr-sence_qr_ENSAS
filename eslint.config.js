import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

const pbGlobals = {
  __hooks: 'readonly',
  $app: 'readonly',
  $apis: 'readonly',
  $os: 'readonly',
  $security: 'readonly',
  $http: 'readonly',
  $filesystem: 'readonly',
  $tokens: 'readonly',
  $mails: 'readonly',
  routerAdd: 'readonly',
  routerUse: 'readonly',
  onBootstrap: 'readonly',
  onRecordCreateRequest: 'readonly',
  onRecordUpdateRequest: 'readonly',
  onRecordValidate: 'readonly',
  onRecordDeleteRequest: 'readonly',
  onRecordCreate: 'readonly',
  onRecordUpdate: 'readonly',
  onRecordDelete: 'readonly',
  onRecordAuthWithPasswordRequest: 'readonly',
  onRecordEnrich: 'readonly',
  onRecordsListRequest: 'readonly',
  onRecordViewRequest: 'readonly',
  onRealtimeConnectRequest: 'readonly',
  onRealtimeSubscribeRequest: 'readonly',
  onRealtimeMessageSend: 'readonly',
  cronAdd: 'readonly',
  Record: 'readonly',
  DynamicModel: 'readonly',
  Collection: 'readonly',
  FileField: 'readonly',
  TextField: 'readonly',
  RelationField: 'readonly',
  SelectField: 'readonly',
  BoolField: 'readonly',
  NumberField: 'readonly',
  DateField: 'readonly',
  JSONField: 'readonly',
  Cookie: 'readonly',
  migrate: 'readonly',
  BadRequestError: 'readonly',
  UnauthorizedError: 'readonly',
  ForbiddenError: 'readonly',
  NotFoundError: 'readonly',
  ApiError: 'readonly',
}

export default [
  {
    ignores: ['pb_public/**', 'pb_data/**', 'node_modules/**', 'dist/**', 'bin/**'],
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/no-v-html': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['pb_hooks/**/*.js', 'pb_migrations/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.es2022,
        ...pbGlobals,
      },
    },
  },
]
