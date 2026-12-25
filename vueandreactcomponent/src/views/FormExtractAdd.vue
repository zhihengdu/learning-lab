<template>
  <div class="hsnlp-main">
    <div class="doc-manager-add form-extract-add">
      <div class="doc-manager-add-input" v-show="!demoDestination && step == 'input'">
        <div class="item item-main">
          <div class="config config-input-or-select clearfix">
            <label>表单模板</label>
            <!--必选，不需要清空按钮-->
            <el-input
              class="input-or-select"
              v-model="mainDoc.template_name"
              placeholder="请选择表单模板"
              size="small"
              readonly
            >
              <el-button slot="append" @click="openSelectTemplate()" v-if="!urlParams.template_id">
                选择表单模板
              </el-button>
            </el-input>
          </div>
          <div class="config clearfix">
            <label id="attachment-source-label" class="attachment-source-label">附件来源</label>
            <div class="content">
              <el-radio-group
                :value="attachmentSource"
                size="small"
                aria-labelledby="attachment-source-label"
                aria-required="true"
                @input="changeAttachmentSource"
              >
                <el-radio-button
                  label="local"
                  @click.native.prevent="changeAttachmentSource('local')"
                >
                  本地上传
                </el-radio-button>
                <el-radio-button
                  label="sorting"
                  @click.native.prevent="changeAttachmentSource('sorting')"
                >
                  从分拣结果选择
                </el-radio-button>
              </el-radio-group>
              <div class="attachment-action">
                <div
                  class="unselected clearfix"
                  v-if="!isLocal || mainDoc.step == 'unselected'"
                  role="button"
                  :aria-hidden="!isLocal"
                  :tabindex="isLocal ? 0 : -1"
                  @click="selectMainDoc()"
                  @keydown.enter.prevent="selectMainDoc()"
                  @keydown.space.prevent="selectMainDoc()"
                >
                  <div class="pic">
                    <span class="icon-plus-circle el-icon-circle-plus-outline"></span>
                    <span class="text">上传</span>
                  </div>
                  <div class="info">
                    <span class="tips"
                      >请选择您要上传的图片、PDF、Excel、邮件等文件<br />（可一次选择多个文件，支持同时上传{{
                        maxNum
                      }}个文件）</span
                    >
                  </div>
                </div>
                <div v-if="!isLocal" class="sorting-entry">
                  <el-button
                    class="sorting-trigger"
                    type="primary"
                    size="small"
                    icon="el-icon-plus"
                    @click="openSortingDialog"
                  >
                    选择附件
                  </el-button>
                </div>
                <div v-else-if="mainDoc.step == 'selected' && mainDoc.fileList.length < maxNum">
                  <el-button class="btn-reselect" type="text" size="small" @click="selectMainDoc()">
                    继续添加
                  </el-button>
                  <span class="unselected-num"
                    >(还可以添加<b>{{ maxNum - mainDoc.fileList.length }}</b
                    >个文件)</span
                  >
                </div>
              </div>
            </div>
          </div>
          <div class="config selected clearfix">
            <label>待抽取附件</label>
            <div class="content attachment-list">
              <div class="attachment-summary">
                <span aria-live="polite">已添加 {{ attachments.length }} 个附件</span>
                <div class="attachment-tools">
                  <span>单次最多{{ maxNum }}个</span>
                  <el-button
                    type="text"
                    size="small"
                    :disabled="!attachments.length"
                    @click="confirmClearAttachments"
                  >
                    清空
                  </el-button>
                </div>
              </div>
              <el-table :data="attachments" :max-height="280" size="small" empty-text="暂无附件">
                <el-table-column type="index" label="序号" width="56" align="center" />
                <el-table-column
                  prop="attachName"
                  label="附件名称"
                  min-width="190"
                  show-overflow-tooltip
                />
                <el-table-column label="来源" width="96">
                  <template #default>
                    <el-tag size="mini" :type="isLocal ? 'info' : ''">{{
                      isLocal ? '本地上传' : '分拣结果'
                    }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="产品" min-width="100" show-overflow-tooltip>
                  <template slot-scope="{ row }">{{ row.proName || '-' }}</template>
                </el-table-column>
                <el-table-column label="管理机构" min-width="120" show-overflow-tooltip>
                  <template slot-scope="{ row }">{{ row.managementOrgName || '-' }}</template>
                </el-table-column>
                <el-table-column label="文件类型" width="104">
                  <template slot-scope="{ row }">
                    <el-tag v-if="row.fileTypeName" size="mini" type="info">{{
                      row.fileTypeName
                    }}</el-tag>
                    <span v-else>-</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="64" align="center">
                  <template slot-scope="{ row, $index }">
                    <el-button type="text" size="mini" @click="removeAttachment(row, $index)"
                      >删除</el-button
                    >
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
          <input
            ref="file1"
            type="file"
            @change="mainDocChanged"
            multiple="multiple"
            accept="image/jpeg,image/png,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,message/rfc822"
            hidden
          />
        </div>
        <div class="submit">
          <el-button type="primary" size="small" @click="submit()">开始表单抽取</el-button>
          <el-button size="small" @click="cancel()">取消</el-button>
        </div>
      </div>

      <div
        class="doc-manager-add-progress doc-manager-add-uploading"
        v-show="!demoDestination && step == 'uploading'"
        v-loading="step == 'uploading'"
        element-loading-text="正在提交表单抽取"
      ></div>
      <div v-if="demoDestination" class="form-extract-return">
        <h2>{{ demoDestination }}</h2>
        <el-button
          type="primary"
          size="small"
          @click="activeCustomTab({ url: '/formExtract/add', query: routeQuery })"
        >
          新建表单抽取
        </el-button>
      </div>
    </div>

    <el-dialog
      :visible.sync="templateData.open"
      title="选择表单模板"
      class="select-form-template-box"
      width="min(560px, calc(100% - 32px))"
      @close="selectTemplateCancel"
    >
      <div class="hsnlp-select-with-page">
        <div class="hd">
          <el-form
            :model="templateData.formItem"
            label-width="80px"
            size="small"
            @submit.native.prevent
          >
            <!-- <h-form-item label="模板类型">
              <h-simple-select v-model="templateData.formItem.type_id" filterable placeholder="请选择模板类型" @on-change="formTemplateTypeChanged">
                <h-select-block :data="formTemplateTypeList"></h-select-block>
              </h-simple-select>
            </h-form-item> -->
            <el-form-item label="模板名称">
              <div class="hsnlp-search-wrap">
                <input
                  class="form-input el-input__inner"
                  v-model="templateData.formItem.template_name"
                  placeholder="请输入模板名称"
                  @input="formTemplateChanged()"
                  @compositionstart="templateData.flag = false"
                  @compositionend="templateData.flag = true"
                />
                <span class="btn-search">
                  <i class="el-icon-search"></i>
                </span>
              </div>
            </el-form-item>
          </el-form>
        </div>
        <div class="bd scroll">
          <el-radio-group class="data-list" v-model="templateData.template_id">
            <el-radio
              :label="item.id"
              :class="{ active: templateData.template_id == item.id }"
              v-for="(item, index) in templateData.list"
              :key="index"
            >
              <span class="template-name" :title="item.template_name">{{
                item.template_name
              }}</span>
              <span class="element-size">({{ item.config_size || '0' }})</span>
            </el-radio>
            <p v-if="!templateData.list.length" class="template-empty">暂无匹配的模板</p>
          </el-radio-group>
          <el-pagination
            v-if="templateData.page.total > 10"
            :current-page="templateData.page.current"
            :total="templateData.page.total"
            layout="prev, pager, next"
            small
            @current-change="templatePageChanged"
          />
        </div>
      </div>
      <div slot="footer">
        <el-button size="small" @click="selectTemplateCancel">取消</el-button>
        <el-button type="primary" size="small" @click="selectTemplateOk">确定</el-button>
      </div>
    </el-dialog>

    <el-dialog
      title="从分拣结果选择产品参数表"
      :visible.sync="sortingDialogVisible"
      width="85%"
      top="5vh"
      class="sorting-dialog"
      append-to-body
      :close-on-click-modal="false"
      @close="closeSortingDialog"
    >
      <el-form
        class="sorting-filters"
        :model="sortingQuery"
        size="small"
        label-position="top"
        @submit.native.prevent="searchSorting"
      >
        <el-form-item label="收件邮箱" prop="receiverEmail">
          <el-input
            v-model.trim="sortingQuery.receiverEmail"
            placeholder="请输入收件邮箱"
            clearable
          />
        </el-form-item>
        <el-form-item label="发件邮箱" prop="senderEmail">
          <el-input
            v-model.trim="sortingQuery.senderEmail"
            placeholder="请输入发件邮箱"
            clearable
          />
        </el-form-item>
        <el-form-item label="收件时间" prop="receivedDateRange" class="sorting-date" required>
          <el-date-picker
            v-model="sortingQuery.receivedDateRange"
            type="datetimerange"
            value-format="yyyyMMddHHmmss"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            :validate-event="false"
          />
        </el-form-item>
        <el-form-item label="邮件标题" prop="emailSubject">
          <el-input
            v-model.trim="sortingQuery.emailSubject"
            placeholder="请输入邮件标题"
            clearable
          />
        </el-form-item>
        <el-form-item label="文件类型" prop="fileType">
          <el-select v-model="sortingQuery.fileType">
            <el-option label="产品参数表" value="2" />
          </el-select>
        </el-form-item>
        <div class="sorting-search-actions">
          <el-button type="primary" size="small" native-type="submit" :loading="sortingLoading"
            >查询</el-button
          >
          <el-button size="small" :disabled="sortingLoading" @click="resetSortingQuery"
            >重置</el-button
          >
        </div>
      </el-form>

      <el-table
        ref="sortingTable"
        class="sorting-results"
        v-loading="sortingLoading"
        :data="sortingRecords"
        :max-height="sortingTableHeight"
        row-key="dataId"
        size="small"
        empty-text="暂无符合条件的附件"
        @select="handleSortingSelectionChange"
        @select-all="handleSortingSelectionChange"
      >
        <el-table-column
          type="selection"
          width="46"
          :selectable="hasSortingDataId"
          reserve-selection
        />
        <el-table-column
          prop="receiverEmail"
          label="收件邮箱"
          min-width="156"
          show-overflow-tooltip
        />
        <el-table-column prop="attachName" label="附件" min-width="180" show-overflow-tooltip />
        <el-table-column
          prop="managementOrgName"
          label="管理机构"
          min-width="105"
          show-overflow-tooltip
        />
        <el-table-column prop="proName" label="产品" min-width="100" show-overflow-tooltip />
        <el-table-column label="文件类型" width="104">
          <template slot-scope="{ row }">
            <el-tag size="mini" type="info">{{ row.fileTypeName || '-' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          prop="emailSubject"
          label="邮件标题"
          min-width="150"
          show-overflow-tooltip
        />
        <el-table-column
          prop="senderEmail"
          label="发件邮箱"
          min-width="140"
          show-overflow-tooltip
        />
        <el-table-column label="操作" width="64" align="center" fixed="right">
          <template slot-scope="{ row }">
            <el-button type="text" size="mini" @click="showDetails(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        class="sorting-pagination"
        layout="total, sizes, prev, pager, next, jumper"
        :current-page="sortingPagination.pageNum"
        :page-size="sortingPagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :total="sortingPagination.total"
        :disabled="sortingLoading"
        small
        @current-change="handleSortingPageChange"
        @size-change="handleSortingSizeChange"
      />

      <div slot="footer" class="sorting-footer">
        <span aria-live="polite">已选 {{ tempSelectedSortingAttachments.length }} 个附件</span>
        <div>
          <el-button size="small" @click="sortingDialogVisible = false">取消</el-button>
          <el-button type="primary" size="small" @click="confirmSortingSelection"
            >确认选择</el-button
          >
        </div>
      </div>
    </el-dialog>

    <el-dialog
      title="分拣附件详情"
      :visible.sync="detailsVisible"
      width="min(620px, calc(100% - 32px))"
      class="sorting-detail"
      append-to-body
    >
      <el-descriptions v-if="detailRecord" :column="1" size="small" border>
        <el-descriptions-item label="附件名称">{{
          detailRecord.attachName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="收件邮箱">{{
          detailRecord.receiverEmail || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="发件邮箱">{{
          detailRecord.senderEmail || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="收件时间">{{
          formatReceivedDate(detailRecord.receivedDate)
        }}</el-descriptions-item>
        <el-descriptions-item label="邮件标题">{{
          detailRecord.emailSubject || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="产品">{{ detailRecord.proName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="管理机构">{{
          detailRecord.managementOrgName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="文件类型">{{
          detailRecord.fileTypeName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="分拣状态">{{
          detailRecord.statusFlagName || detailRecord.statusFlag || '-'
        }}</el-descriptions-item>
      </el-descriptions>
      <el-button slot="footer" size="small" @click="detailsVisible = false">关闭</el-button>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import dayjs from 'dayjs'

const ADD_DOC_URL = '/ocr/form/extract/doc/add'
const SORTING_DATE_FORMAT = 'YYYYMMDDHHmmss'
const DEMO_DESTINATIONS = {
  '/formExtract': '表单抽取',
  '/formExtract/formTemplate/record': '抽取记录',
  '/formExtract/formTemplate': '表单模板',
}
const DEMO_TEMPLATES = [
  { id: 'demo-product-parameters', template_name: '产品参数表抽取模板', config_size: 8 },
  { id: 'demo-product-info', template_name: '产品信息抽取模板', config_size: 5 },
]

// 模拟项目缺少原表单模板接口，保留选择模板所需的最小数据。
function getStatusCode() {
  return window.IDS_LOCAL_CONFIG ? window.IDS_LOCAL_CONFIG.statusCode : '0'
}

function mockTemplateResponse(data) {
  return Promise.resolve({ data: { status: getStatusCode(), data } })
}

function getFormTemplateList({ template_name }) {
  const list = DEMO_TEMPLATES.filter(item => item.template_name.includes(template_name))
  list.totalCount = list.length
  return mockTemplateResponse(list)
}

function getFormTemplateDetail({ id }) {
  return mockTemplateResponse(DEMO_TEMPLATES.find(item => item.id == id) || { template_name: '' })
}

function getFormTemplateTypeList() {
  return mockTemplateResponse({ existType: [{ id: 'product', typeName: '产品资料' }] })
}

function getValueOrDefault(value, defaultValue) {
  return value == null ? defaultValue : value
}

function needRefreshExists(needRefresh, pages) {
  return needRefresh.some(entry =>
    pages.some(page => entry.from === page.from && entry.to === page.to),
  )
}

function clearTemplateData(templateData) {
  templateData.open = false
  templateData.flag = true
  templateData.template_id = ''
  templateData.old_type_id = ''
  templateData.formItem.type_id = ''
  templateData.formItem.template_name = ''
  templateData.formItem.page_no = 1
  templateData.page.total = 0
  templateData.page.current = 1
  templateData.list = []
}

function checkRules(rules) {
  for (const { rule, value, messageFormat } of rules) {
    if (rule === 'required' && (!value || (Array.isArray(value) && !value.length))) {
      return messageFormat
    }
    const maxLength = /^maxLength\[(\d+)\]$/.exec(rule)
    if (maxLength && value.length > Number(maxLength[1])) {
      return messageFormat.replace('${ruleValue}', maxLength[1])
    }
  }
  return ''
}

function isValidFileType(file) {
  return /\.(jpe?g|png|pdf|xlsx?|eml)$/i.test(file.name)
}

function getSortingRecordsList(params) {
  return axios.post('/sorting/records/list', params)
}

function defaultSortingQuery() {
  const now = dayjs()
  return {
    receiverEmail: '',
    senderEmail: '',
    emailSubject: '',
    receivedDateRange: [
      now.subtract(1, 'year').format(SORTING_DATE_FORMAT),
      now.format(SORTING_DATE_FORMAT),
    ],
    fileType: '2',
  }
}

const mockProducts = [
  ['稳盈短债', '启明基金'],
  ['均衡精选', '远山资产'],
  ['红利优选', '长川资管'],
]
const mockSortingRecords = Array.from({ length: 25 }, (_, index) => {
  const [proName, managementOrgName] = mockProducts[index % mockProducts.length]
  const received = dayjs().subtract(index + 1, 'day')
  return {
    objectId: 'sorting-' + (index + 1),
    dataId: 'attachment-' + (index + 1),
    attachName: proName + '_产品参数表_' + received.format('YYYYMMDD') + '.xlsx',
    receiverEmail: index % 2 ? 'funds@example.com' : 'sorting@example.com',
    senderEmail: 'ops' + ((index % mockProducts.length) + 1) + '@example.com',
    receivedDate: received.format(SORTING_DATE_FORMAT),
    emailSubject: proName + ' · 产品参数表',
    proName,
    managementOrgName,
    fileType: '2',
    fileTypeName: '产品参数表',
    statusFlag: '2',
    statusFlagName: '已确认',
  }
})

function queryMockSortingRecords(params) {
  const matched = mockSortingRecords.filter(
    row =>
      row.fileType === params.fileType &&
      row.statusFlag === params.statusFlag &&
      (!params.receiverEmail || row.receiverEmail === params.receiverEmail) &&
      row.senderEmail.toLowerCase().includes(params.senderEmail.toLowerCase()) &&
      row.emailSubject.includes(params.emailSubject) &&
      row.receivedDate >= params.receivedStartDate &&
      row.receivedDate <= params.receivedEndDate,
  )
  const start = (params.pageNum - 1) * params.pageSize
  return {
    code: '0',
    records: matched.slice(start, start + params.pageSize),
    total: matched.length,
    size: params.pageSize,
    current: params.pageNum,
  }
}

function uniqueSortingAttachments(records) {
  return records.filter(
    (row, index) => records.findIndex(item => item.dataId === row.dataId) === index,
  )
}

export default {
  name: 'idsFormExtractAdd',
  props: {
    mock: { type: Boolean, default: true },
    formApi: { type: Object, default: () => ({}) },
    navigateTab: { type: Function, default: null },
  },
  data() {
    let options = {}

    options.maxNum = 20

    options.initialized = false

    // 步骤
    options.step = 'input'

    options.urlParams = {
      template_id: '',
    }

    options.formTemplateTypeList = []

    options.mainDoc = {
      step: 'unselected',
      template_name: '',
      template_id: '',
      fileList: [],
    }

    options.columns1 = [
      {
        title: '文件',
        key: 'name',
      },
      {
        title: '操作',
        key: 'action',
        width: 80,
        render: (h, params) => {
          return h('div', [
            h(
              'Button',
              {
                props: {
                  type: 'text',
                  size: 'small',
                },
                on: {
                  click: () => {
                    this.removeMainDoc(params.index)
                  },
                },
              },
              '删除',
            ),
          ])
        },
      },
    ]

    options.templateData = {
      open: false,
      flag: true,
      template_id: '',
      old_type_id: '',
      formItem: {
        type_id: '',
        template_name: '',
        page_no: 1,
        page_count: 999999999,
      },
      page: {
        total: 0,
        current: 1,
      },
      list: [],
    }

    options.attachmentSource = 'local'
    options.sortingDialogVisible = false
    options.sortingLoading = false
    options.sortingQuery = defaultSortingQuery()
    options.sortingFilters = null
    options.sortingPagination = { pageNum: 1, pageSize: 10, total: 0 }
    options.sortingRecords = []
    options.sortingTableHeight = 360
    options.selectedSortingAttachments = []
    options.tempSelectedSortingAttachments = []
    options.detailsVisible = false
    options.detailRecord = null

    options.demoDestination = ''
    options.demoQuery = {}

    return options
  },
  computed: {
    needRefresh() {
      return this.$store ? this.$store.getters.needRefresh || [] : []
    },
    routeQuery() {
      return this.$route ? this.$route.query : this.demoQuery
    },
    isLocal() {
      return this.attachmentSource === 'local'
    },
    attachments() {
      if (!this.isLocal) return this.selectedSortingAttachments
      return this.mainDoc.fileList.map(file => ({
        attachName: file.name,
        fileTypeName: file.fileTypeName,
      }))
    },
  },
  created() {
    if (!this.$route) this.readDemoLocation()
  },
  mounted() {
    if (!this.$route) window.addEventListener('popstate', this.handleDemoNavigation)
    this.$nextTick(() => {
      if (!this.initialized && !this.demoDestination) this.activatePage()
    })
  },
  beforeDestroy() {
    if (!this.$route) window.removeEventListener('popstate', this.handleDemoNavigation)
  },
  methods: {
    //=S 选择模板
    openSelectTemplate() {
      clearTemplateData(this.templateData)
      this.getFormTemplateList(1)
      this.templateData.open = true
    },
    selectTemplateOk() {
      if (this.templateData.template_id) {
        let template_name = ''
        for (let i = 0; i < this.templateData.list.length; i++) {
          let item = this.templateData.list[i]
          if (item.id == this.templateData.template_id) {
            template_name = item.template_name
            break
          }
        }

        this.mainDoc.template_id = this.templateData.template_id
        this.mainDoc.template_name = template_name
      }
      this.selectTemplateCancel()
    },
    selectTemplateCancel() {
      this.templateData.open = false
    },
    getFormTemplateList(current) {
      // 重置选择
      this.templateData.template_id = ''
      this.templateData.formItem.page_no = current

      const query = this.formApi.getFormTemplateList || getFormTemplateList
      query(this.templateData.formItem).then(res => {
        if (res.data.status === getStatusCode()) {
          this.templateData.list = res.data.data
          this.templateData.page.total = res.data.data.totalCount
          this.templateData.page.current = current
        } else {
          this.$message.error(res.data.statusMsg)
        }
      })
    },
    getFormTemplateTypeList() {
      const query = this.formApi.getFormTemplateTypeList || getFormTemplateTypeList
      query({
        type_name: '',
        page_no: 1,
        page_count: 10000,
      }).then(res => {
        if (res.data.status === getStatusCode()) {
          let formTemplateTypeList = []
          if (res.data.data.existType) {
            res.data.data.existType.forEach(v => {
              formTemplateTypeList.push({
                value: v.id,
                label: v.typeName,
              })
            })
          }
          this.formTemplateTypeList = formTemplateTypeList
        }
      })
    },
    formTemplateTypeChanged() {
      if (this.templateData.old_type_id == this.templateData.formItem.type_id) {
        return
      }

      this.templateData.old_type_id = this.templateData.formItem.type_id

      this.templateData.formItem.template_name = ''
      this.getFormTemplateList(1)
    },
    formTemplateChanged() {
      if (this.templateData.flag) {
        this.getFormTemplateList(1)
      }
    },
    templatePageChanged(current) {
      this.getFormTemplateList(current)
    },
    //=E 选择模板

    // 跳转
    jumpToIndex() {
      this.beforeJumpToIndex()

      if (this.urlParams.template_id) {
        if (this.$store) {
          this.$store.dispatch('addNeedRefresh', {
            from: '/formExtract/add',
            to: '/formExtract/formTemplate/record',
          })
        }

        this.activeCustomTab({
          url: '/formExtract/formTemplate/record',
          query: {
            isCloseDetetail: this.routeQuery.isCloseDetetail,
            template_id: this.urlParams.template_id,
          },
        })
      } else {
        if (this.$store) {
          this.$store.dispatch('addNeedRefresh', {
            from: '/formExtract/add',
            to: '/formExtract',
          })
        }

        this.activeCustomTab({
          url: '/formExtract',
          query: {
            isCloseDetetail: this.routeQuery.isCloseDetetail,
          },
        })
      }
    },
    jumpToInput() {
      this.step = 'input'
    },
    jumpToUploading() {
      this.step = 'uploading'
    },

    clearTemplateCondition() {
      this.mainDoc.template_id = ''
      this.mainDoc.template_name = ''
    },
    clearMainDoc() {
      this.clearTemplateCondition()

      this.mainDoc.step = 'unselected'
      this.mainDoc.fileList = []
    },
    beforeJumpToIndex() {
      this.clearFile()
      clearTemplateData(this.templateData)
      if (this.urlParams.template_id) {
        this.mainDoc.step = 'unselected'
        this.mainDoc.fileList = []
      } else {
        this.clearTemplateCondition()
        this.mainDoc.step = 'unselected'
        this.mainDoc.fileList = []
      }

      this.resetAttachmentSource()
      this.step = 'input'
    },
    clear() {
      this.clearFile()
      clearTemplateData(this.templateData)
      this.clearMainDoc()
      this.resetAttachmentSource()
      this.step = 'input'
    },

    //=S 选择文件
    selectMainDoc() {
      this.$refs.file1.click()
    },
    clearFile() {
      this.$refs.file1.value = ''
    },
    fileExists(file) {
      for (let i = 0; i < this.mainDoc.fileList.length; i++) {
        let item = this.mainDoc.fileList[i]
        if (file.name == item.name && file.size == item.size) {
          return true
        }
      }

      return false
    },
    mainDocChanged(event) {
      let files = event.target.files
      if (files.length + this.mainDoc.fileList.length > this.maxNum) {
        this.$message.warning({
          message: '最多选择' + this.maxNum + '个文件，请重新选择',
          duration: 5000,
        })
        this.clearFile() // 清空
        return
      }

      if (files.length) {
        let len = files.length

        for (let i = 0; i < len; i++) {
          if (!this.fileExists(files[i])) {
            this.mainDoc.fileList.push(files[i])
          }
        }
        this.mainDoc.step = 'selected'
        this.clearFile() // 清空
      }
    },
    removeMainDoc(index) {
      this.mainDoc.fileList.splice(index, 1)
      if (!this.mainDoc.fileList.length) this.mainDoc.step = 'unselected'
    },
    //=E 选择文件

    //=S 提交
    checkParams() {
      const fileList = this.isLocal ? this.mainDoc.fileList : this.selectedSortingAttachments
      let checkResult = checkRules([
        {
          rule: 'required',
          name: '表单模板',
          value: this.mainDoc.template_id,
          messageFormat: '请选择表单模板',
        },
        {
          rule: 'required',
          name: '附件来源',
          value: this.isLocal || this.attachmentSource === 'sorting',
          messageFormat: '请选择附件来源',
        },
        {
          rule: 'required',
          name: '文件',
          value: fileList,
          messageFormat: '请选择文件',
        },
        {
          rule: 'maxLength[' + this.maxNum + ']',
          name: '文件',
          value: fileList,
          messageFormat: '最多选择${ruleValue}个文件',
        },
      ])

      if (checkResult) {
        return checkResult
      }

      if (!this.isLocal) {
        return fileList.some(row => !this.hasSortingDataId(row))
          ? '所选分拣附件缺少有效的附件ID'
          : ''
      }

      for (let i = 0; i < this.mainDoc.fileList.length; i++) {
        if (!isValidFileType(this.mainDoc.fileList[i])) {
          return '只能选择JPG、JPEG、PNG、PDF、XLS、XLSX、EML等格式文件'
        }
      }

      return ''
    },
    getParams() {
      var formdata = new FormData()

      formdata.append('template_id', this.mainDoc.template_id)
      if (!this.isLocal) {
        const fileIds = this.selectedSortingAttachments.map(item => item.dataId)
        fileIds.forEach(id => formdata.append('file_ids', id))
        return formdata
      }
      if (this.mainDoc.fileList.length) {
        this.mainDoc.fileList.forEach(v => {
          formdata.append('doc_files', v)
          formdata.append('relUrl', ADD_DOC_URL)
          formdata.append('treeIdx', '/formExtract/add')
        })
      }

      return formdata
    },
    addDocSuccess(json) {
      this.jumpToInput()
      const { status, statusMsg, code, msg } = json || {}
      if (status === getStatusCode() || (status === undefined && code === '0')) {
        this.jumpToIndex()
      } else {
        this.$message.error(statusMsg || msg || '新建表单抽取失败')
      }
    },
    addDocError(error) {
      this.$message.error(error instanceof Error ? error.message : error)
      this.jumpToInput()
    },
    addDoc(formdata) {
      this.jumpToUploading()

      if (this.formApi.addDoc) {
        this.formApi.addDoc({
          data: formdata,
          success: this.addDocSuccess,
          error: this.addDocError,
        })
      } else if (this.mock) {
        this.addDocError('演示环境未连接表单抽取服务')
      } else {
        axios
          .post(ADD_DOC_URL, formdata)
          .then(({ data }) => this.addDocSuccess(data), this.addDocError)
      }
    },
    submit() {
      let checkResult = this.checkParams()
      if (checkResult) {
        this.$message.error(checkResult)
        return
      }
      let formdata = this.getParams()

      this.addDoc(formdata)
    },
    cancel() {
      this.jumpToIndex()
    },
    //=E 提交

    // 获取模板名称
    getFormTemplateDetail(id) {
      const query = this.formApi.getFormTemplateDetail || getFormTemplateDetail
      query({ id: id }).then(res => {
        if (res.data.status === getStatusCode()) {
          this.mainDoc.template_name = res.data.data.template_name
        }
      })
    },

    async changeAttachmentSource(source) {
      if (source === this.attachmentSource || this.step !== 'input') return
      if (this.attachments.length) {
        try {
          await this.$confirm('切换附件来源将清空当前已选择的附件，是否继续？', '切换附件来源', {
            type: 'warning',
            confirmButtonText: '确定',
            cancelButtonText: '取消',
          })
        } catch {
          return
        }
      }
      this.clearAttachments()
      this.attachmentSource = source
    },
    async confirmClearAttachments() {
      if (!this.attachments.length) return
      try {
        await this.$confirm('确定清空当前已选择的附件吗？', '清空附件', {
          type: 'warning',
          confirmButtonText: '确定',
          cancelButtonText: '取消',
        })
      } catch {
        return
      }
      this.clearAttachments()
    },
    clearAttachments() {
      if (this.isLocal) {
        this.clearFile()
        this.mainDoc.step = 'unselected'
        this.mainDoc.fileList = []
      } else {
        this.selectedSortingAttachments = []
        this.tempSelectedSortingAttachments = []
      }
    },
    removeAttachment(row, index) {
      if (this.isLocal) {
        this.removeMainDoc(index)
      } else {
        this.selectedSortingAttachments = this.selectedSortingAttachments.filter(
          item => item.dataId !== row.dataId,
        )
      }
    },
    resetAttachmentSource() {
      this.attachmentSource = 'local'
      this.selectedSortingAttachments = []
      this.sortingDialogVisible = false
    },

    openSortingDialog() {
      this.tempSelectedSortingAttachments = this.selectedSortingAttachments.slice()
      this.sortingRecords = []
      this.sortingPagination.total = 0
      this.sortingTableHeight = Math.max(180, Math.min(400, Math.floor(window.innerHeight * 0.45)))
      this.sortingDialogVisible = true
      this.resetSortingQuery()
    },
    closeSortingDialog() {
      this.tempSelectedSortingAttachments = []
      if (this.$refs.sortingTable) this.$refs.sortingTable.clearSelection()
      this.sortingFilters = null
      this.sortingLoading = false
      this.detailsVisible = false
      this.detailRecord = null
    },
    resetSortingQuery() {
      this.sortingQuery = defaultSortingQuery()
      return this.searchSorting()
    },
    searchSorting() {
      if (this.sortingLoading) return
      const { receiverEmail, senderEmail, emailSubject, receivedDateRange } = this.sortingQuery
      const [receivedStartDate, receivedEndDate] = receivedDateRange || []
      if (!receivedStartDate || !receivedEndDate) {
        this.$message.warning('请选择收件时间')
        return
      }
      this.sortingFilters = {
        receiverEmail,
        senderEmail,
        emailSubject,
        receivedStartDate,
        receivedEndDate,
        fileType: '2',
        statusFlag: '2',
        ruleSource: '0',
      }
      return this.querySortingRecords(1)
    },
    async querySortingRecords(pageNum) {
      const filters = this.sortingFilters
      if (!filters || this.sortingLoading) return

      this.sortingPagination.pageNum = pageNum
      this.sortingLoading = true
      const params = { ...filters, pageNum, pageSize: this.sortingPagination.pageSize }
      try {
        const result = this.mock
          ? queryMockSortingRecords(params)
          : (await getSortingRecordsList(params)).data
        if (this.sortingFilters !== filters) return
        if (result.code !== '0') throw new Error(result.msg || '查询分拣记录失败')

        this.sortingRecords = uniqueSortingAttachments(result.records || [])
        this.sortingPagination.total = result.total
        await this.$nextTick()
        if (this.sortingFilters === filters) this.restoreSortingSelection()
      } catch (error) {
        if (this.sortingFilters === filters) {
          this.sortingRecords = []
          this.sortingPagination.total = 0
          this.sortingPagination.pageNum = 1
          this.$message.error(error.message || '查询分拣记录失败')
        }
      } finally {
        if (this.sortingFilters === filters) this.sortingLoading = false
      }
    },
    handleSortingPageChange(pageNum) {
      if (pageNum !== this.sortingPagination.pageNum) this.querySortingRecords(pageNum)
    },
    handleSortingSizeChange(pageSize) {
      if (pageSize === this.sortingPagination.pageSize) return
      this.sortingPagination.pageSize = pageSize
      this.querySortingRecords(1)
    },
    hasSortingDataId(row) {
      return typeof row.dataId === 'string' && row.dataId.trim() !== ''
    },
    restoreSortingSelection() {
      const table = this.$refs.sortingTable
      if (!table) return
      const ids = this.tempSelectedSortingAttachments.map(row => row.dataId)
      this.sortingRecords.forEach(row => table.toggleRowSelection(row, ids.includes(row.dataId)))
    },
    handleSortingSelectionChange(selection) {
      // 当前页的勾选变更不影响其他页已经暂存的附件。
      const pageIds = this.sortingRecords.map(row => row.dataId)
      const selectedIds = selection.map(row => row.dataId)
      const nextSelection = this.tempSelectedSortingAttachments.filter(
        row => !pageIds.includes(row.dataId) || selectedIds.includes(row.dataId),
      )
      this.sortingRecords.forEach(row => {
        if (
          selectedIds.includes(row.dataId) &&
          !nextSelection.some(item => item.dataId === row.dataId)
        ) {
          nextSelection.push(row)
        }
      })

      if (nextSelection.length > this.maxNum) {
        this.$message.warning('单次最多选择' + this.maxNum + '个附件')
        // 等表格更新复选框后再恢复，避免原生 checked 状态残留。
        this.$nextTick(this.restoreSortingSelection)
        return
      }
      this.tempSelectedSortingAttachments = nextSelection
    },
    confirmSortingSelection() {
      const attachments = uniqueSortingAttachments(this.tempSelectedSortingAttachments)
      if (attachments.length > this.maxNum) {
        this.$message.warning('单次最多选择' + this.maxNum + '个附件')
        return
      }
      this.selectedSortingAttachments = attachments
      this.sortingDialogVisible = false
    },
    showDetails(row) {
      this.detailRecord = row
      this.detailsVisible = true
    },
    formatReceivedDate(value) {
      return value
        ? String(value).replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3 $4:$5:$6')
        : '-'
    },

    // 模拟项目没有原有标签页，使用现有演示入口展示返回位置。
    readDemoLocation() {
      this.demoQuery = Object.fromEntries(new URLSearchParams(window.location.search))
      this.demoDestination = DEMO_DESTINATIONS[window.location.pathname] || ''
    },
    handleDemoNavigation() {
      this.readDemoLocation()
      if (!this.demoDestination) this.activatePage()
    },
    activeCustomTab(page) {
      if (this.navigateTab) {
        this.navigateTab(page)
      } else if (this.$router) {
        this.$router.push({ path: page.url, query: page.query })
      } else {
        const params = new URLSearchParams({ demo: 'form-extract' })
        Object.entries(page.query).forEach(([key, value]) => {
          if (value != null) params.set(key, value)
        })
        window.history.pushState(null, '', page.url + '?' + params.toString())
        this.handleDemoNavigation()
      }
    },
    activatePage() {
      // if (!isValidLicense()) {
      //   jumpToLicense(this)
      //   return
      // }

      let needRefreshPages = [
        {
          from: '/formExtract',
          to: '/formExtract/add',
        },
        {
          from: '/formExtract/formTemplate/record',
          to: '/formExtract/add',
        },
        {
          from: '/formExtract/formTemplate',
          to: '/formExtract/add',
        },
      ]

      let template_id = getValueOrDefault(this.routeQuery.template_id, '')

      // 未初始化
      if (!this.initialized) {
        this.mainDoc.template_id = template_id
        if (template_id) {
          this.getFormTemplateDetail(template_id)
        }
        // 已初始化
      } else {
        if (
          this.urlParams.template_id != template_id ||
          needRefreshExists(this.needRefresh, needRefreshPages)
        ) {
          this.clear()
          this.mainDoc.template_id = template_id
          if (template_id) {
            this.getFormTemplateDetail(template_id)
          }
        } else {
          // 保留缓存的表单。
        }
      }

      this.urlParams.template_id = template_id
      this.initialized = true
      if (this.$store) {
        needRefreshPages.forEach(v => {
          this.$store.dispatch('removeNeedRefresh', v)
        })
      }

      this.getFormTemplateTypeList()
    },
  },
  activated() {
    if (!this.demoDestination) this.activatePage()
  },
}
</script>
<style scoped>
.hsnlp-main {
  color: #303133;
  font-size: 14px;
}

.doc-manager-add {
  padding: 20px;
}

.item-main .config {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.item-main .config > label {
  line-height: 32px;
}

.input-or-select {
  width: 380px;
  max-width: 100%;
}

.input-or-select .el-button {
  color: #409eff;
}

.attachment-source-label::before {
  margin-right: 4px;
  color: #f56c6c;
  content: '*';
}

.attachment-action {
  display: grid;
  grid-template-columns: minmax(0, max-content);
  margin-top: 10px;
}

.sorting-trigger {
  min-width: 112px;
}

.unselected,
.sorting-entry {
  grid-area: 1 / 1;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
}

.unselected {
  gap: 12px;
  cursor: pointer;
}

/* 分拣入口沿用上传区域的尺寸，上传提示换行时也能对齐。 */
.unselected[aria-hidden='true'] {
  visibility: hidden;
}

.unselected:hover,
.unselected:focus-visible {
  border-color: #409eff;
}

.unselected .pic {
  display: flex;
  flex: 0 0 40px;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: #409eff;
}

.unselected .icon-plus-circle {
  font-size: 20px;
}

.unselected .tips,
.unselected-num {
  color: #606266;
  font-size: 12px;
  line-height: 1.6;
}

.btn-reselect {
  margin-right: 8px;
}

.attachment-list {
  overflow: hidden;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
}

.attachment-summary,
.attachment-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 12px;
}

.attachment-summary {
  justify-content: space-between;
  padding: 0 12px;
  min-height: 36px;
  border-bottom: 1px solid #ebeef5;
}

.attachment-tools {
  color: #909399;
  font-size: 12px;
}

.submit {
  padding-left: 96px;
}

.doc-manager-add-uploading {
  min-height: 120px;
}

.hsnlp-search-wrap {
  position: relative;
}

.hsnlp-search-wrap .form-input {
  height: 32px;
  padding-right: 30px;
}

.hsnlp-search-wrap .btn-search {
  position: absolute;
  right: 10px;
  color: #909399;
  pointer-events: none;
}

.data-list {
  height: 400px;
  max-height: 42vh;
  overflow: auto;
  display: block;
}

.data-list .el-radio {
  display: block;
  padding: 8px 0;
  white-space: normal;
}

.element-size,
.template-empty {
  color: #909399;
}

.sorting-dialog ::v-deep .el-dialog {
  display: flex;
  flex-direction: column;
  max-height: 90vh;
  margin-bottom: 0;
}

.sorting-dialog ::v-deep .el-dialog__header {
  border-bottom: 1px solid #ebeef5;
}

.sorting-dialog ::v-deep .el-dialog__body {
  min-height: 0;
  padding: 12px 20px;
  overflow: auto;
}

.sorting-dialog ::v-deep .el-dialog__footer {
  border-top: 1px solid #ebeef5;
}

.sorting-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0 12px;
}

.sorting-filters .el-form-item {
  flex: 1 1 160px;
  min-width: 0;
  max-width: 260px;
  margin-bottom: 12px;
}

.sorting-filters .el-form-item ::v-deep .el-form-item__label {
  padding-bottom: 2px;
  line-height: 22px;
}

.sorting-filters .sorting-date {
  flex-basis: 340px;
  max-width: 420px;
}

.sorting-filters .el-select,
.sorting-filters .el-date-editor {
  width: 100%;
}

.sorting-search-actions {
  margin-bottom: 12px;
}

.sorting-results {
  width: 100%;
  border: 1px solid #ebeef5;
}

.sorting-pagination,
.sorting-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 0;
}

.sorting-pagination {
  justify-content: flex-end;
  padding: 12px 0 0;
}

.sorting-footer {
  justify-content: space-between;
}

.sorting-footer > div {
  margin-left: auto;
}

.sorting-detail ::v-deep .el-dialog__body {
  max-height: 55vh;
  overflow: auto;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .doc-manager-add {
    padding: 12px 8px;
  }

  .item-main .config {
    grid-template-columns: 74px minmax(0, 1fr);
    gap: 8px;
  }

  .submit {
    padding-left: 82px;
  }

  .sorting-filters ::v-deep .el-range-input {
    font-size: 11px;
  }
}
</style>
