import path from 'path'
import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { en as adminLanguage } from '@payloadcms/translations/languages/en'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { Courses } from './collections/Courses'
import { Notebooks } from './collections/Notebooks'
import { NotebookFolders } from './collections/NotebookFolders'
import { Notes } from './collections/Notes'
import { Recordings } from './collections/Recordings'
import { CourseFiles } from './collections/CourseFiles'
import { SharedResources } from './collections/SharedResources'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || 'local-dev-secret-key-change-me-12345',
db: sqliteAdapter({
  client: {
    url:
      process.env.TURSO_DATABASE_URL ||
      `file:${path.resolve(dirname, '../payload.db')}`,
    authToken: process.env.TURSO_DATABASE_URL
      ? process.env.TURSO_AUTH_TOKEN
      : undefined,
  },
  push: true,
}),
  editor: lexicalEditor({}),
  admin: {
    user: Admins.slug,
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en: adminLanguage },
  },
  collections: [
    Admins,
    Users,
    Media,
    Folders,
    Tags,
    Courses,
    NotebookFolders,
    Notebooks,
    Notes,
    Recordings,
    CourseFiles,
    SharedResources,
  ],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  plugins: [mcpPlugin({})],
})
