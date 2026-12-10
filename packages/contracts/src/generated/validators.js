'use strict';
export const validateUsage = validate10;
const schema11 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageView',
  type: 'object',
  properties: {
    errors: { type: 'string' },
    excluded: { type: 'string' },
    files: { type: 'string' },
    finished: { type: 'boolean' },
    jobId: { type: ['string', 'null'] },
    nodes: { type: 'array', items: { $ref: '#/definitions/UsageNodeView' } },
    partial: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['nodes', 'files', 'errors', 'excluded', 'partial', 'finished'],
  definitions: {
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    UsageNodeView: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        name: { type: 'string' },
        parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
        path: { $ref: '#/definitions/BrowsePath' },
      },
      additionalProperties: false,
      required: ['name', 'path', 'bytes'],
    },
  },
};
const schema12 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    name: { type: 'string' },
    parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
    path: { $ref: '#/definitions/BrowsePath' },
  },
  additionalProperties: false,
  required: ['name', 'path', 'bytes'],
};
const schema13 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
function validate11(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.bytes === undefined && (missing0 = 'bytes'))
      ) {
        validate11.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'bytes' ||
            key0 === 'name' ||
            key0 === 'parent' ||
            key0 === 'path'
          )) {
            validate11.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.bytes !== undefined) {
            const _errs2 = errors;
            if (typeof data.bytes !== 'string') {
              validate11.errors = [
                {
                  instancePath: instancePath + '/bytes',
                  schemaPath: '#/properties/bytes/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== undefined) {
              const _errs4 = errors;
              if (typeof data.name !== 'string') {
                validate11.errors = [
                  {
                    instancePath: instancePath + '/name',
                    schemaPath: '#/properties/name/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.parent !== undefined) {
                let data2 = data.parent;
                const _errs6 = errors;
                if (
                  !(
                    typeof data2 == 'number' &&
                    !(data2 % 1) &&
                    !isNaN(data2)
                  ) &&
                  data2 !== null
                ) {
                  validate11.errors = [
                    {
                      instancePath: instancePath + '/parent',
                      schemaPath: '#/properties/parent/type',
                      keyword: 'type',
                      params: { type: schema12.properties.parent.type },
                      message: 'must be integer,null',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 < 0 || isNaN(data2)) {
                      validate11.errors = [
                        {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/properties/parent/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.path !== undefined) {
                  let data3 = data.path;
                  const _errs8 = errors;
                  const _errs10 = errors;
                  let valid2 = false;
                  let passing0 = null;
                  const _errs11 = errors;
                  if (errors === _errs11) {
                    if (
                      data3 &&
                      typeof data3 == 'object' &&
                      !Array.isArray(data3)
                    ) {
                      let missing1;
                      if (data3.Unix === undefined && (missing1 = 'Unix')) {
                        const err0 = {
                          instancePath: instancePath + '/path',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/0/required',
                          keyword: 'required',
                          params: { missingProperty: missing1 },
                          message:
                            "must have required property '" + missing1 + "'",
                        };
                        if (vErrors === null) {
                          vErrors = [err0];
                        } else {
                          vErrors.push(err0);
                        }
                        errors++;
                      } else {
                        const _errs13 = errors;
                        for (const key1 in data3) {
                          if (!(key1 === 'Unix')) {
                            const err1 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                              keyword: 'additionalProperties',
                              params: { additionalProperty: key1 },
                              message: 'must NOT have additional properties',
                            };
                            if (vErrors === null) {
                              vErrors = [err1];
                            } else {
                              vErrors.push(err1);
                            }
                            errors++;
                            break;
                          }
                        }
                        if (_errs13 === errors) {
                          if (data3.Unix !== undefined) {
                            let data4 = data3.Unix;
                            const _errs14 = errors;
                            if (errors === _errs14) {
                              if (Array.isArray(data4)) {
                                var valid4 = true;
                                const len0 = data4.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  let data5 = data4[i0];
                                  const _errs16 = errors;
                                  if (!(
                                    typeof data5 == 'number' &&
                                    !(data5 % 1) &&
                                    !isNaN(data5)
                                  )) {
                                    const err2 = {
                                      instancePath:
                                        instancePath + '/path/Unix/' + i0,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err2];
                                    } else {
                                      vErrors.push(err2);
                                    }
                                    errors++;
                                  }
                                  if (errors === _errs16) {
                                    if (typeof data5 == 'number') {
                                      if (data5 > 255 || isNaN(data5)) {
                                        const err3 = {
                                          instancePath:
                                            instancePath + '/path/Unix/' + i0,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                          keyword: 'maximum',
                                          params: {
                                            comparison: '<=',
                                            limit: 255,
                                          },
                                          message: 'must be <= 255',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err3];
                                        } else {
                                          vErrors.push(err3);
                                        }
                                        errors++;
                                      } else {
                                        if (data5 < 0 || isNaN(data5)) {
                                          const err4 = {
                                            instancePath:
                                              instancePath + '/path/Unix/' + i0,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                            keyword: 'minimum',
                                            params: {
                                              comparison: '>=',
                                              limit: 0,
                                            },
                                            message: 'must be >= 0',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err4];
                                          } else {
                                            vErrors.push(err4);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                  var valid4 = _errs16 === errors;
                                  if (!valid4) {
                                    break;
                                  }
                                }
                              } else {
                                const err5 = {
                                  instancePath: instancePath + '/path/Unix',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                };
                                if (vErrors === null) {
                                  vErrors = [err5];
                                } else {
                                  vErrors.push(err5);
                                }
                                errors++;
                              }
                            }
                          }
                        }
                      }
                    } else {
                      const err6 = {
                        instancePath: instancePath + '/path',
                        schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                        keyword: 'type',
                        params: { type: 'object' },
                        message: 'must be object',
                      };
                      if (vErrors === null) {
                        vErrors = [err6];
                      } else {
                        vErrors.push(err6);
                      }
                      errors++;
                    }
                  }
                  var _valid0 = _errs11 === errors;
                  if (_valid0) {
                    valid2 = true;
                    passing0 = 0;
                  }
                  const _errs18 = errors;
                  if (errors === _errs18) {
                    if (
                      data3 &&
                      typeof data3 == 'object' &&
                      !Array.isArray(data3)
                    ) {
                      let missing2;
                      if (
                        data3.Windows === undefined &&
                        (missing2 = 'Windows')
                      ) {
                        const err7 = {
                          instancePath: instancePath + '/path',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/1/required',
                          keyword: 'required',
                          params: { missingProperty: missing2 },
                          message:
                            "must have required property '" + missing2 + "'",
                        };
                        if (vErrors === null) {
                          vErrors = [err7];
                        } else {
                          vErrors.push(err7);
                        }
                        errors++;
                      } else {
                        const _errs20 = errors;
                        for (const key2 in data3) {
                          if (!(key2 === 'Windows')) {
                            const err8 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                              keyword: 'additionalProperties',
                              params: { additionalProperty: key2 },
                              message: 'must NOT have additional properties',
                            };
                            if (vErrors === null) {
                              vErrors = [err8];
                            } else {
                              vErrors.push(err8);
                            }
                            errors++;
                            break;
                          }
                        }
                        if (_errs20 === errors) {
                          if (data3.Windows !== undefined) {
                            let data6 = data3.Windows;
                            const _errs21 = errors;
                            if (errors === _errs21) {
                              if (Array.isArray(data6)) {
                                var valid6 = true;
                                const len1 = data6.length;
                                for (let i1 = 0; i1 < len1; i1++) {
                                  let data7 = data6[i1];
                                  const _errs23 = errors;
                                  if (!(
                                    typeof data7 == 'number' &&
                                    !(data7 % 1) &&
                                    !isNaN(data7)
                                  )) {
                                    const err9 = {
                                      instancePath:
                                        instancePath + '/path/Windows/' + i1,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err9];
                                    } else {
                                      vErrors.push(err9);
                                    }
                                    errors++;
                                  }
                                  if (errors === _errs23) {
                                    if (typeof data7 == 'number') {
                                      if (data7 > 65535 || isNaN(data7)) {
                                        const err10 = {
                                          instancePath:
                                            instancePath +
                                            '/path/Windows/' +
                                            i1,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                          keyword: 'maximum',
                                          params: {
                                            comparison: '<=',
                                            limit: 65535,
                                          },
                                          message: 'must be <= 65535',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err10];
                                        } else {
                                          vErrors.push(err10);
                                        }
                                        errors++;
                                      } else {
                                        if (data7 < 0 || isNaN(data7)) {
                                          const err11 = {
                                            instancePath:
                                              instancePath +
                                              '/path/Windows/' +
                                              i1,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                            keyword: 'minimum',
                                            params: {
                                              comparison: '>=',
                                              limit: 0,
                                            },
                                            message: 'must be >= 0',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err11];
                                          } else {
                                            vErrors.push(err11);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                  var valid6 = _errs23 === errors;
                                  if (!valid6) {
                                    break;
                                  }
                                }
                              } else {
                                const err12 = {
                                  instancePath: instancePath + '/path/Windows',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                };
                                if (vErrors === null) {
                                  vErrors = [err12];
                                } else {
                                  vErrors.push(err12);
                                }
                                errors++;
                              }
                            }
                          }
                        }
                      }
                    } else {
                      const err13 = {
                        instancePath: instancePath + '/path',
                        schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                        keyword: 'type',
                        params: { type: 'object' },
                        message: 'must be object',
                      };
                      if (vErrors === null) {
                        vErrors = [err13];
                      } else {
                        vErrors.push(err13);
                      }
                      errors++;
                    }
                  }
                  var _valid0 = _errs18 === errors;
                  if (_valid0 && valid2) {
                    valid2 = false;
                    passing0 = [passing0, 1];
                  } else {
                    if (_valid0) {
                      valid2 = true;
                      passing0 = 1;
                    }
                  }
                  if (!valid2) {
                    const err14 = {
                      instancePath: instancePath + '/path',
                      schemaPath: '#/definitions/BrowsePath/oneOf',
                      keyword: 'oneOf',
                      params: { passingSchemas: passing0 },
                      message: 'must match exactly one schema in oneOf',
                    };
                    if (vErrors === null) {
                      vErrors = [err14];
                    } else {
                      vErrors.push(err14);
                    }
                    errors++;
                    validate11.errors = vErrors;
                    return false;
                  } else {
                    errors = _errs10;
                    if (vErrors !== null) {
                      if (_errs10) {
                        vErrors.length = _errs10;
                      } else {
                        vErrors = null;
                      }
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate11.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate11.errors = vErrors;
  return errors === 0;
}
function validate10(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.nodes === undefined && (missing0 = 'nodes')) ||
        (data.files === undefined && (missing0 = 'files')) ||
        (data.errors === undefined && (missing0 = 'errors')) ||
        (data.excluded === undefined && (missing0 = 'excluded')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.finished === undefined && (missing0 = 'finished'))
      ) {
        validate10.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'errors' ||
            key0 === 'excluded' ||
            key0 === 'files' ||
            key0 === 'finished' ||
            key0 === 'jobId' ||
            key0 === 'nodes' ||
            key0 === 'partial'
          )) {
            validate10.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.errors !== undefined) {
            const _errs2 = errors;
            if (typeof data.errors !== 'string') {
              validate10.errors = [
                {
                  instancePath: instancePath + '/errors',
                  schemaPath: '#/properties/errors/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.excluded !== undefined) {
              const _errs4 = errors;
              if (typeof data.excluded !== 'string') {
                validate10.errors = [
                  {
                    instancePath: instancePath + '/excluded',
                    schemaPath: '#/properties/excluded/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.files !== undefined) {
                const _errs6 = errors;
                if (typeof data.files !== 'string') {
                  validate10.errors = [
                    {
                      instancePath: instancePath + '/files',
                      schemaPath: '#/properties/files/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.finished !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.finished !== 'boolean') {
                    validate10.errors = [
                      {
                        instancePath: instancePath + '/finished',
                        schemaPath: '#/properties/finished/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.jobId !== undefined) {
                    let data4 = data.jobId;
                    const _errs10 = errors;
                    if (typeof data4 !== 'string' && data4 !== null) {
                      validate10.errors = [
                        {
                          instancePath: instancePath + '/jobId',
                          schemaPath: '#/properties/jobId/type',
                          keyword: 'type',
                          params: { type: schema11.properties.jobId.type },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.nodes !== undefined) {
                      let data5 = data.nodes;
                      const _errs12 = errors;
                      if (errors === _errs12) {
                        if (Array.isArray(data5)) {
                          var valid1 = true;
                          const len0 = data5.length;
                          for (let i0 = 0; i0 < len0; i0++) {
                            const _errs14 = errors;
                            if (
                              !validate11(data5[i0], {
                                instancePath: instancePath + '/nodes/' + i0,
                                parentData: data5,
                                parentDataProperty: i0,
                                rootData,
                              })
                            ) {
                              vErrors =
                                vErrors === null
                                  ? validate11.errors
                                  : vErrors.concat(validate11.errors);
                              errors = vErrors.length;
                            }
                            var valid1 = _errs14 === errors;
                            if (!valid1) {
                              break;
                            }
                          }
                        } else {
                          validate10.errors = [
                            {
                              instancePath: instancePath + '/nodes',
                              schemaPath: '#/properties/nodes/type',
                              keyword: 'type',
                              params: { type: 'array' },
                              message: 'must be array',
                            },
                          ];
                          return false;
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.partial !== undefined) {
                        const _errs15 = errors;
                        if (typeof data.partial !== 'boolean') {
                          validate10.errors = [
                            {
                              instancePath: instancePath + '/partial',
                              schemaPath: '#/properties/partial/type',
                              keyword: 'type',
                              params: { type: 'boolean' },
                              message: 'must be boolean',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs15 === errors;
                      } else {
                        var valid0 = true;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate10.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate10.errors = vErrors;
  return errors === 0;
}
export const validateBrowse = validate13;
const schema14 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'BrowsePage',
  type: 'object',
  properties: {
    entries: { type: 'array', items: { $ref: '#/definitions/BrowseEntry' } },
    errors: { type: 'string' },
    location: { type: 'string' },
    offset: { type: 'integer', format: 'uint', minimum: 0 },
    parent: { anyOf: [{ $ref: '#/definitions/BrowsePath' }, { type: 'null' }] },
    partial: { type: 'boolean' },
    path: { $ref: '#/definitions/BrowsePath' },
    snapshot: { type: 'string' },
    total: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'snapshot',
    'location',
    'path',
    'entries',
    'offset',
    'total',
    'partial',
    'errors',
  ],
  definitions: {
    BrowseEntry: {
      type: 'object',
      properties: {
        bytes: { type: ['string', 'null'] },
        created: { type: ['integer', 'null'], format: 'int64' },
        error: { type: ['string', 'null'] },
        id: { type: 'string' },
        kind: { type: 'string' },
        modified: { type: ['integer', 'null'], format: 'int64' },
        name: { type: 'string' },
        path: { $ref: '#/definitions/BrowsePath' },
        readOnly: { type: ['boolean', 'null'] },
      },
      additionalProperties: false,
      required: ['id', 'name', 'path', 'kind'],
    },
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
  },
};
const schema16 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
const func2 = Object.prototype.hasOwnProperty;
const schema15 = {
  type: 'object',
  properties: {
    bytes: { type: ['string', 'null'] },
    created: { type: ['integer', 'null'], format: 'int64' },
    error: { type: ['string', 'null'] },
    id: { type: 'string' },
    kind: { type: 'string' },
    modified: { type: ['integer', 'null'], format: 'int64' },
    name: { type: 'string' },
    path: { $ref: '#/definitions/BrowsePath' },
    readOnly: { type: ['boolean', 'null'] },
  },
  additionalProperties: false,
  required: ['id', 'name', 'path', 'kind'],
};
function validate14(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.kind === undefined && (missing0 = 'kind'))
      ) {
        validate14.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema15.properties, key0)) {
            validate14.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.bytes !== undefined) {
            let data0 = data.bytes;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate14.errors = [
                {
                  instancePath: instancePath + '/bytes',
                  schemaPath: '#/properties/bytes/type',
                  keyword: 'type',
                  params: { type: schema15.properties.bytes.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.created !== undefined) {
              let data1 = data.created;
              const _errs4 = errors;
              if (
                !(typeof data1 == 'number' && !(data1 % 1) && !isNaN(data1)) &&
                data1 !== null
              ) {
                validate14.errors = [
                  {
                    instancePath: instancePath + '/created',
                    schemaPath: '#/properties/created/type',
                    keyword: 'type',
                    params: { type: schema15.properties.created.type },
                    message: 'must be integer,null',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.error !== undefined) {
                let data2 = data.error;
                const _errs6 = errors;
                if (typeof data2 !== 'string' && data2 !== null) {
                  validate14.errors = [
                    {
                      instancePath: instancePath + '/error',
                      schemaPath: '#/properties/error/type',
                      keyword: 'type',
                      params: { type: schema15.properties.error.type },
                      message: 'must be string,null',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.id !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.id !== 'string') {
                    validate14.errors = [
                      {
                        instancePath: instancePath + '/id',
                        schemaPath: '#/properties/id/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.kind !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.kind !== 'string') {
                      validate14.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/properties/kind/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.modified !== undefined) {
                      let data5 = data.modified;
                      const _errs12 = errors;
                      if (
                        !(
                          typeof data5 == 'number' &&
                          !(data5 % 1) &&
                          !isNaN(data5)
                        ) &&
                        data5 !== null
                      ) {
                        validate14.errors = [
                          {
                            instancePath: instancePath + '/modified',
                            schemaPath: '#/properties/modified/type',
                            keyword: 'type',
                            params: { type: schema15.properties.modified.type },
                            message: 'must be integer,null',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.name !== undefined) {
                        const _errs14 = errors;
                        if (typeof data.name !== 'string') {
                          validate14.errors = [
                            {
                              instancePath: instancePath + '/name',
                              schemaPath: '#/properties/name/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.path !== undefined) {
                          let data7 = data.path;
                          const _errs16 = errors;
                          const _errs18 = errors;
                          let valid2 = false;
                          let passing0 = null;
                          const _errs19 = errors;
                          if (errors === _errs19) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing1;
                              if (
                                data7.Unix === undefined &&
                                (missing1 = 'Unix')
                              ) {
                                const err0 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/required',
                                  keyword: 'required',
                                  params: { missingProperty: missing1 },
                                  message:
                                    "must have required property '" +
                                    missing1 +
                                    "'",
                                };
                                if (vErrors === null) {
                                  vErrors = [err0];
                                } else {
                                  vErrors.push(err0);
                                }
                                errors++;
                              } else {
                                const _errs21 = errors;
                                for (const key1 in data7) {
                                  if (!(key1 === 'Unix')) {
                                    const err1 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                      keyword: 'additionalProperties',
                                      params: { additionalProperty: key1 },
                                      message:
                                        'must NOT have additional properties',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err1];
                                    } else {
                                      vErrors.push(err1);
                                    }
                                    errors++;
                                    break;
                                  }
                                }
                                if (_errs21 === errors) {
                                  if (data7.Unix !== undefined) {
                                    let data8 = data7.Unix;
                                    const _errs22 = errors;
                                    if (errors === _errs22) {
                                      if (Array.isArray(data8)) {
                                        var valid4 = true;
                                        const len0 = data8.length;
                                        for (let i0 = 0; i0 < len0; i0++) {
                                          let data9 = data8[i0];
                                          const _errs24 = errors;
                                          if (!(
                                            typeof data9 == 'number' &&
                                            !(data9 % 1) &&
                                            !isNaN(data9)
                                          )) {
                                            const err2 = {
                                              instancePath:
                                                instancePath +
                                                '/path/Unix/' +
                                                i0,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                              keyword: 'type',
                                              params: { type: 'integer' },
                                              message: 'must be integer',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err2];
                                            } else {
                                              vErrors.push(err2);
                                            }
                                            errors++;
                                          }
                                          if (errors === _errs24) {
                                            if (typeof data9 == 'number') {
                                              if (data9 > 255 || isNaN(data9)) {
                                                const err3 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Unix/' +
                                                    i0,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                  keyword: 'maximum',
                                                  params: {
                                                    comparison: '<=',
                                                    limit: 255,
                                                  },
                                                  message: 'must be <= 255',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err3];
                                                } else {
                                                  vErrors.push(err3);
                                                }
                                                errors++;
                                              } else {
                                                if (data9 < 0 || isNaN(data9)) {
                                                  const err4 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/path/Unix/' +
                                                      i0,
                                                    schemaPath:
                                                      '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                    keyword: 'minimum',
                                                    params: {
                                                      comparison: '>=',
                                                      limit: 0,
                                                    },
                                                    message: 'must be >= 0',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err4];
                                                  } else {
                                                    vErrors.push(err4);
                                                  }
                                                  errors++;
                                                }
                                              }
                                            }
                                          }
                                          var valid4 = _errs24 === errors;
                                          if (!valid4) {
                                            break;
                                          }
                                        }
                                      } else {
                                        const err5 = {
                                          instancePath:
                                            instancePath + '/path/Unix',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                          keyword: 'type',
                                          params: { type: 'array' },
                                          message: 'must be array',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err5];
                                        } else {
                                          vErrors.push(err5);
                                        }
                                        errors++;
                                      }
                                    }
                                  }
                                }
                              }
                            } else {
                              const err6 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/0/type',
                                keyword: 'type',
                                params: { type: 'object' },
                                message: 'must be object',
                              };
                              if (vErrors === null) {
                                vErrors = [err6];
                              } else {
                                vErrors.push(err6);
                              }
                              errors++;
                            }
                          }
                          var _valid0 = _errs19 === errors;
                          if (_valid0) {
                            valid2 = true;
                            passing0 = 0;
                          }
                          const _errs26 = errors;
                          if (errors === _errs26) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing2;
                              if (
                                data7.Windows === undefined &&
                                (missing2 = 'Windows')
                              ) {
                                const err7 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/required',
                                  keyword: 'required',
                                  params: { missingProperty: missing2 },
                                  message:
                                    "must have required property '" +
                                    missing2 +
                                    "'",
                                };
                                if (vErrors === null) {
                                  vErrors = [err7];
                                } else {
                                  vErrors.push(err7);
                                }
                                errors++;
                              } else {
                                const _errs28 = errors;
                                for (const key2 in data7) {
                                  if (!(key2 === 'Windows')) {
                                    const err8 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                      keyword: 'additionalProperties',
                                      params: { additionalProperty: key2 },
                                      message:
                                        'must NOT have additional properties',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err8];
                                    } else {
                                      vErrors.push(err8);
                                    }
                                    errors++;
                                    break;
                                  }
                                }
                                if (_errs28 === errors) {
                                  if (data7.Windows !== undefined) {
                                    let data10 = data7.Windows;
                                    const _errs29 = errors;
                                    if (errors === _errs29) {
                                      if (Array.isArray(data10)) {
                                        var valid6 = true;
                                        const len1 = data10.length;
                                        for (let i1 = 0; i1 < len1; i1++) {
                                          let data11 = data10[i1];
                                          const _errs31 = errors;
                                          if (!(
                                            typeof data11 == 'number' &&
                                            !(data11 % 1) &&
                                            !isNaN(data11)
                                          )) {
                                            const err9 = {
                                              instancePath:
                                                instancePath +
                                                '/path/Windows/' +
                                                i1,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                              keyword: 'type',
                                              params: { type: 'integer' },
                                              message: 'must be integer',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err9];
                                            } else {
                                              vErrors.push(err9);
                                            }
                                            errors++;
                                          }
                                          if (errors === _errs31) {
                                            if (typeof data11 == 'number') {
                                              if (
                                                data11 > 65535 ||
                                                isNaN(data11)
                                              ) {
                                                const err10 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Windows/' +
                                                    i1,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                  keyword: 'maximum',
                                                  params: {
                                                    comparison: '<=',
                                                    limit: 65535,
                                                  },
                                                  message: 'must be <= 65535',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err10];
                                                } else {
                                                  vErrors.push(err10);
                                                }
                                                errors++;
                                              } else {
                                                if (
                                                  data11 < 0 ||
                                                  isNaN(data11)
                                                ) {
                                                  const err11 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/path/Windows/' +
                                                      i1,
                                                    schemaPath:
                                                      '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                    keyword: 'minimum',
                                                    params: {
                                                      comparison: '>=',
                                                      limit: 0,
                                                    },
                                                    message: 'must be >= 0',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err11];
                                                  } else {
                                                    vErrors.push(err11);
                                                  }
                                                  errors++;
                                                }
                                              }
                                            }
                                          }
                                          var valid6 = _errs31 === errors;
                                          if (!valid6) {
                                            break;
                                          }
                                        }
                                      } else {
                                        const err12 = {
                                          instancePath:
                                            instancePath + '/path/Windows',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                          keyword: 'type',
                                          params: { type: 'array' },
                                          message: 'must be array',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err12];
                                        } else {
                                          vErrors.push(err12);
                                        }
                                        errors++;
                                      }
                                    }
                                  }
                                }
                              }
                            } else {
                              const err13 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/1/type',
                                keyword: 'type',
                                params: { type: 'object' },
                                message: 'must be object',
                              };
                              if (vErrors === null) {
                                vErrors = [err13];
                              } else {
                                vErrors.push(err13);
                              }
                              errors++;
                            }
                          }
                          var _valid0 = _errs26 === errors;
                          if (_valid0 && valid2) {
                            valid2 = false;
                            passing0 = [passing0, 1];
                          } else {
                            if (_valid0) {
                              valid2 = true;
                              passing0 = 1;
                            }
                          }
                          if (!valid2) {
                            const err14 = {
                              instancePath: instancePath + '/path',
                              schemaPath: '#/definitions/BrowsePath/oneOf',
                              keyword: 'oneOf',
                              params: { passingSchemas: passing0 },
                              message: 'must match exactly one schema in oneOf',
                            };
                            if (vErrors === null) {
                              vErrors = [err14];
                            } else {
                              vErrors.push(err14);
                            }
                            errors++;
                            validate14.errors = vErrors;
                            return false;
                          } else {
                            errors = _errs18;
                            if (vErrors !== null) {
                              if (_errs18) {
                                vErrors.length = _errs18;
                              } else {
                                vErrors = null;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.readOnly !== undefined) {
                            let data12 = data.readOnly;
                            const _errs33 = errors;
                            if (
                              typeof data12 !== 'boolean' &&
                              data12 !== null
                            ) {
                              validate14.errors = [
                                {
                                  instancePath: instancePath + '/readOnly',
                                  schemaPath: '#/properties/readOnly/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema15.properties.readOnly.type,
                                  },
                                  message: 'must be boolean,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs33 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate14.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate14.errors = vErrors;
  return errors === 0;
}
function validate13(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.snapshot === undefined && (missing0 = 'snapshot')) ||
        (data.location === undefined && (missing0 = 'location')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.entries === undefined && (missing0 = 'entries')) ||
        (data.offset === undefined && (missing0 = 'offset')) ||
        (data.total === undefined && (missing0 = 'total')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.errors === undefined && (missing0 = 'errors'))
      ) {
        validate13.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema14.properties, key0)) {
            validate13.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.entries !== undefined) {
            let data0 = data.entries;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate14(data0[i0], {
                      instancePath: instancePath + '/entries/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate14.errors
                        : vErrors.concat(validate14.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate13.errors = [
                  {
                    instancePath: instancePath + '/entries',
                    schemaPath: '#/properties/entries/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.errors !== undefined) {
              const _errs5 = errors;
              if (typeof data.errors !== 'string') {
                validate13.errors = [
                  {
                    instancePath: instancePath + '/errors',
                    schemaPath: '#/properties/errors/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.location !== undefined) {
                const _errs7 = errors;
                if (typeof data.location !== 'string') {
                  validate13.errors = [
                    {
                      instancePath: instancePath + '/location',
                      schemaPath: '#/properties/location/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.offset !== undefined) {
                  let data4 = data.offset;
                  const _errs9 = errors;
                  if (!(
                    typeof data4 == 'number' &&
                    !(data4 % 1) &&
                    !isNaN(data4)
                  )) {
                    validate13.errors = [
                      {
                        instancePath: instancePath + '/offset',
                        schemaPath: '#/properties/offset/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs9) {
                    if (typeof data4 == 'number') {
                      if (data4 < 0 || isNaN(data4)) {
                        validate13.errors = [
                          {
                            instancePath: instancePath + '/offset',
                            schemaPath: '#/properties/offset/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.parent !== undefined) {
                    let data5 = data.parent;
                    const _errs11 = errors;
                    const _errs12 = errors;
                    let valid2 = false;
                    const _errs13 = errors;
                    const _errs15 = errors;
                    let valid4 = false;
                    let passing0 = null;
                    const _errs16 = errors;
                    if (errors === _errs16) {
                      if (
                        data5 &&
                        typeof data5 == 'object' &&
                        !Array.isArray(data5)
                      ) {
                        let missing1;
                        if (data5.Unix === undefined && (missing1 = 'Unix')) {
                          const err0 = {
                            instancePath: instancePath + '/parent',
                            schemaPath:
                              '#/definitions/BrowsePath/oneOf/0/required',
                            keyword: 'required',
                            params: { missingProperty: missing1 },
                            message:
                              "must have required property '" + missing1 + "'",
                          };
                          if (vErrors === null) {
                            vErrors = [err0];
                          } else {
                            vErrors.push(err0);
                          }
                          errors++;
                        } else {
                          const _errs18 = errors;
                          for (const key1 in data5) {
                            if (!(key1 === 'Unix')) {
                              const err1 = {
                                instancePath: instancePath + '/parent',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key1 },
                                message: 'must NOT have additional properties',
                              };
                              if (vErrors === null) {
                                vErrors = [err1];
                              } else {
                                vErrors.push(err1);
                              }
                              errors++;
                              break;
                            }
                          }
                          if (_errs18 === errors) {
                            if (data5.Unix !== undefined) {
                              let data6 = data5.Unix;
                              const _errs19 = errors;
                              if (errors === _errs19) {
                                if (Array.isArray(data6)) {
                                  var valid6 = true;
                                  const len1 = data6.length;
                                  for (let i1 = 0; i1 < len1; i1++) {
                                    let data7 = data6[i1];
                                    const _errs21 = errors;
                                    if (!(
                                      typeof data7 == 'number' &&
                                      !(data7 % 1) &&
                                      !isNaN(data7)
                                    )) {
                                      const err2 = {
                                        instancePath:
                                          instancePath + '/parent/Unix/' + i1,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                        keyword: 'type',
                                        params: { type: 'integer' },
                                        message: 'must be integer',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err2];
                                      } else {
                                        vErrors.push(err2);
                                      }
                                      errors++;
                                    }
                                    if (errors === _errs21) {
                                      if (typeof data7 == 'number') {
                                        if (data7 > 255 || isNaN(data7)) {
                                          const err3 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Unix/' +
                                              i1,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                            keyword: 'maximum',
                                            params: {
                                              comparison: '<=',
                                              limit: 255,
                                            },
                                            message: 'must be <= 255',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err3];
                                          } else {
                                            vErrors.push(err3);
                                          }
                                          errors++;
                                        } else {
                                          if (data7 < 0 || isNaN(data7)) {
                                            const err4 = {
                                              instancePath:
                                                instancePath +
                                                '/parent/Unix/' +
                                                i1,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err4];
                                            } else {
                                              vErrors.push(err4);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                    var valid6 = _errs21 === errors;
                                    if (!valid6) {
                                      break;
                                    }
                                  }
                                } else {
                                  const err5 = {
                                    instancePath: instancePath + '/parent/Unix',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err5];
                                  } else {
                                    vErrors.push(err5);
                                  }
                                  errors++;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        const err6 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        };
                        if (vErrors === null) {
                          vErrors = [err6];
                        } else {
                          vErrors.push(err6);
                        }
                        errors++;
                      }
                    }
                    var _valid1 = _errs16 === errors;
                    if (_valid1) {
                      valid4 = true;
                      passing0 = 0;
                    }
                    const _errs23 = errors;
                    if (errors === _errs23) {
                      if (
                        data5 &&
                        typeof data5 == 'object' &&
                        !Array.isArray(data5)
                      ) {
                        let missing2;
                        if (
                          data5.Windows === undefined &&
                          (missing2 = 'Windows')
                        ) {
                          const err7 = {
                            instancePath: instancePath + '/parent',
                            schemaPath:
                              '#/definitions/BrowsePath/oneOf/1/required',
                            keyword: 'required',
                            params: { missingProperty: missing2 },
                            message:
                              "must have required property '" + missing2 + "'",
                          };
                          if (vErrors === null) {
                            vErrors = [err7];
                          } else {
                            vErrors.push(err7);
                          }
                          errors++;
                        } else {
                          const _errs25 = errors;
                          for (const key2 in data5) {
                            if (!(key2 === 'Windows')) {
                              const err8 = {
                                instancePath: instancePath + '/parent',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key2 },
                                message: 'must NOT have additional properties',
                              };
                              if (vErrors === null) {
                                vErrors = [err8];
                              } else {
                                vErrors.push(err8);
                              }
                              errors++;
                              break;
                            }
                          }
                          if (_errs25 === errors) {
                            if (data5.Windows !== undefined) {
                              let data8 = data5.Windows;
                              const _errs26 = errors;
                              if (errors === _errs26) {
                                if (Array.isArray(data8)) {
                                  var valid8 = true;
                                  const len2 = data8.length;
                                  for (let i2 = 0; i2 < len2; i2++) {
                                    let data9 = data8[i2];
                                    const _errs28 = errors;
                                    if (!(
                                      typeof data9 == 'number' &&
                                      !(data9 % 1) &&
                                      !isNaN(data9)
                                    )) {
                                      const err9 = {
                                        instancePath:
                                          instancePath +
                                          '/parent/Windows/' +
                                          i2,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                        keyword: 'type',
                                        params: { type: 'integer' },
                                        message: 'must be integer',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err9];
                                      } else {
                                        vErrors.push(err9);
                                      }
                                      errors++;
                                    }
                                    if (errors === _errs28) {
                                      if (typeof data9 == 'number') {
                                        if (data9 > 65535 || isNaN(data9)) {
                                          const err10 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Windows/' +
                                              i2,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                            keyword: 'maximum',
                                            params: {
                                              comparison: '<=',
                                              limit: 65535,
                                            },
                                            message: 'must be <= 65535',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err10];
                                          } else {
                                            vErrors.push(err10);
                                          }
                                          errors++;
                                        } else {
                                          if (data9 < 0 || isNaN(data9)) {
                                            const err11 = {
                                              instancePath:
                                                instancePath +
                                                '/parent/Windows/' +
                                                i2,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err11];
                                            } else {
                                              vErrors.push(err11);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                    var valid8 = _errs28 === errors;
                                    if (!valid8) {
                                      break;
                                    }
                                  }
                                } else {
                                  const err12 = {
                                    instancePath:
                                      instancePath + '/parent/Windows',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err12];
                                  } else {
                                    vErrors.push(err12);
                                  }
                                  errors++;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        const err13 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        };
                        if (vErrors === null) {
                          vErrors = [err13];
                        } else {
                          vErrors.push(err13);
                        }
                        errors++;
                      }
                    }
                    var _valid1 = _errs23 === errors;
                    if (_valid1 && valid4) {
                      valid4 = false;
                      passing0 = [passing0, 1];
                    } else {
                      if (_valid1) {
                        valid4 = true;
                        passing0 = 1;
                      }
                    }
                    if (!valid4) {
                      const err14 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/definitions/BrowsePath/oneOf',
                        keyword: 'oneOf',
                        params: { passingSchemas: passing0 },
                        message: 'must match exactly one schema in oneOf',
                      };
                      if (vErrors === null) {
                        vErrors = [err14];
                      } else {
                        vErrors.push(err14);
                      }
                      errors++;
                    } else {
                      errors = _errs15;
                      if (vErrors !== null) {
                        if (_errs15) {
                          vErrors.length = _errs15;
                        } else {
                          vErrors = null;
                        }
                      }
                    }
                    var _valid0 = _errs13 === errors;
                    valid2 = valid2 || _valid0;
                    if (!valid2) {
                      const _errs30 = errors;
                      if (data5 !== null) {
                        const err15 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/properties/parent/anyOf/1/type',
                          keyword: 'type',
                          params: { type: 'null' },
                          message: 'must be null',
                        };
                        if (vErrors === null) {
                          vErrors = [err15];
                        } else {
                          vErrors.push(err15);
                        }
                        errors++;
                      }
                      var _valid0 = _errs30 === errors;
                      valid2 = valid2 || _valid0;
                    }
                    if (!valid2) {
                      const err16 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/properties/parent/anyOf',
                        keyword: 'anyOf',
                        params: {},
                        message: 'must match a schema in anyOf',
                      };
                      if (vErrors === null) {
                        vErrors = [err16];
                      } else {
                        vErrors.push(err16);
                      }
                      errors++;
                      validate13.errors = vErrors;
                      return false;
                    } else {
                      errors = _errs12;
                      if (vErrors !== null) {
                        if (_errs12) {
                          vErrors.length = _errs12;
                        } else {
                          vErrors = null;
                        }
                      }
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.partial !== undefined) {
                      const _errs32 = errors;
                      if (typeof data.partial !== 'boolean') {
                        validate13.errors = [
                          {
                            instancePath: instancePath + '/partial',
                            schemaPath: '#/properties/partial/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs32 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.path !== undefined) {
                        let data11 = data.path;
                        const _errs34 = errors;
                        const _errs36 = errors;
                        let valid10 = false;
                        let passing1 = null;
                        const _errs37 = errors;
                        if (errors === _errs37) {
                          if (
                            data11 &&
                            typeof data11 == 'object' &&
                            !Array.isArray(data11)
                          ) {
                            let missing3;
                            if (
                              data11.Unix === undefined &&
                              (missing3 = 'Unix')
                            ) {
                              const err17 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/0/required',
                                keyword: 'required',
                                params: { missingProperty: missing3 },
                                message:
                                  "must have required property '" +
                                  missing3 +
                                  "'",
                              };
                              if (vErrors === null) {
                                vErrors = [err17];
                              } else {
                                vErrors.push(err17);
                              }
                              errors++;
                            } else {
                              const _errs39 = errors;
                              for (const key3 in data11) {
                                if (!(key3 === 'Unix')) {
                                  const err18 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                    keyword: 'additionalProperties',
                                    params: { additionalProperty: key3 },
                                    message:
                                      'must NOT have additional properties',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err18];
                                  } else {
                                    vErrors.push(err18);
                                  }
                                  errors++;
                                  break;
                                }
                              }
                              if (_errs39 === errors) {
                                if (data11.Unix !== undefined) {
                                  let data12 = data11.Unix;
                                  const _errs40 = errors;
                                  if (errors === _errs40) {
                                    if (Array.isArray(data12)) {
                                      var valid12 = true;
                                      const len3 = data12.length;
                                      for (let i3 = 0; i3 < len3; i3++) {
                                        let data13 = data12[i3];
                                        const _errs42 = errors;
                                        if (!(
                                          typeof data13 == 'number' &&
                                          !(data13 % 1) &&
                                          !isNaN(data13)
                                        )) {
                                          const err19 = {
                                            instancePath:
                                              instancePath + '/path/Unix/' + i3,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err19];
                                          } else {
                                            vErrors.push(err19);
                                          }
                                          errors++;
                                        }
                                        if (errors === _errs42) {
                                          if (typeof data13 == 'number') {
                                            if (data13 > 255 || isNaN(data13)) {
                                              const err20 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Unix/' +
                                                  i3,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                keyword: 'maximum',
                                                params: {
                                                  comparison: '<=',
                                                  limit: 255,
                                                },
                                                message: 'must be <= 255',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err20];
                                              } else {
                                                vErrors.push(err20);
                                              }
                                              errors++;
                                            } else {
                                              if (data13 < 0 || isNaN(data13)) {
                                                const err21 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Unix/' +
                                                    i3,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err21];
                                                } else {
                                                  vErrors.push(err21);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                        var valid12 = _errs42 === errors;
                                        if (!valid12) {
                                          break;
                                        }
                                      }
                                    } else {
                                      const err22 = {
                                        instancePath:
                                          instancePath + '/path/Unix',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                        keyword: 'type',
                                        params: { type: 'array' },
                                        message: 'must be array',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err22];
                                      } else {
                                        vErrors.push(err22);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            const err23 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
                            };
                            if (vErrors === null) {
                              vErrors = [err23];
                            } else {
                              vErrors.push(err23);
                            }
                            errors++;
                          }
                        }
                        var _valid2 = _errs37 === errors;
                        if (_valid2) {
                          valid10 = true;
                          passing1 = 0;
                        }
                        const _errs44 = errors;
                        if (errors === _errs44) {
                          if (
                            data11 &&
                            typeof data11 == 'object' &&
                            !Array.isArray(data11)
                          ) {
                            let missing4;
                            if (
                              data11.Windows === undefined &&
                              (missing4 = 'Windows')
                            ) {
                              const err24 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/1/required',
                                keyword: 'required',
                                params: { missingProperty: missing4 },
                                message:
                                  "must have required property '" +
                                  missing4 +
                                  "'",
                              };
                              if (vErrors === null) {
                                vErrors = [err24];
                              } else {
                                vErrors.push(err24);
                              }
                              errors++;
                            } else {
                              const _errs46 = errors;
                              for (const key4 in data11) {
                                if (!(key4 === 'Windows')) {
                                  const err25 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                    keyword: 'additionalProperties',
                                    params: { additionalProperty: key4 },
                                    message:
                                      'must NOT have additional properties',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err25];
                                  } else {
                                    vErrors.push(err25);
                                  }
                                  errors++;
                                  break;
                                }
                              }
                              if (_errs46 === errors) {
                                if (data11.Windows !== undefined) {
                                  let data14 = data11.Windows;
                                  const _errs47 = errors;
                                  if (errors === _errs47) {
                                    if (Array.isArray(data14)) {
                                      var valid14 = true;
                                      const len4 = data14.length;
                                      for (let i4 = 0; i4 < len4; i4++) {
                                        let data15 = data14[i4];
                                        const _errs49 = errors;
                                        if (!(
                                          typeof data15 == 'number' &&
                                          !(data15 % 1) &&
                                          !isNaN(data15)
                                        )) {
                                          const err26 = {
                                            instancePath:
                                              instancePath +
                                              '/path/Windows/' +
                                              i4,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err26];
                                          } else {
                                            vErrors.push(err26);
                                          }
                                          errors++;
                                        }
                                        if (errors === _errs49) {
                                          if (typeof data15 == 'number') {
                                            if (
                                              data15 > 65535 ||
                                              isNaN(data15)
                                            ) {
                                              const err27 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Windows/' +
                                                  i4,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                keyword: 'maximum',
                                                params: {
                                                  comparison: '<=',
                                                  limit: 65535,
                                                },
                                                message: 'must be <= 65535',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err27];
                                              } else {
                                                vErrors.push(err27);
                                              }
                                              errors++;
                                            } else {
                                              if (data15 < 0 || isNaN(data15)) {
                                                const err28 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Windows/' +
                                                    i4,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err28];
                                                } else {
                                                  vErrors.push(err28);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                        var valid14 = _errs49 === errors;
                                        if (!valid14) {
                                          break;
                                        }
                                      }
                                    } else {
                                      const err29 = {
                                        instancePath:
                                          instancePath + '/path/Windows',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                        keyword: 'type',
                                        params: { type: 'array' },
                                        message: 'must be array',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err29];
                                      } else {
                                        vErrors.push(err29);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            const err30 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
                            };
                            if (vErrors === null) {
                              vErrors = [err30];
                            } else {
                              vErrors.push(err30);
                            }
                            errors++;
                          }
                        }
                        var _valid2 = _errs44 === errors;
                        if (_valid2 && valid10) {
                          valid10 = false;
                          passing1 = [passing1, 1];
                        } else {
                          if (_valid2) {
                            valid10 = true;
                            passing1 = 1;
                          }
                        }
                        if (!valid10) {
                          const err31 = {
                            instancePath: instancePath + '/path',
                            schemaPath: '#/definitions/BrowsePath/oneOf',
                            keyword: 'oneOf',
                            params: { passingSchemas: passing1 },
                            message: 'must match exactly one schema in oneOf',
                          };
                          if (vErrors === null) {
                            vErrors = [err31];
                          } else {
                            vErrors.push(err31);
                          }
                          errors++;
                          validate13.errors = vErrors;
                          return false;
                        } else {
                          errors = _errs36;
                          if (vErrors !== null) {
                            if (_errs36) {
                              vErrors.length = _errs36;
                            } else {
                              vErrors = null;
                            }
                          }
                        }
                        var valid0 = _errs34 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.snapshot !== undefined) {
                          const _errs51 = errors;
                          if (typeof data.snapshot !== 'string') {
                            validate13.errors = [
                              {
                                instancePath: instancePath + '/snapshot',
                                schemaPath: '#/properties/snapshot/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs51 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.total !== undefined) {
                            let data17 = data.total;
                            const _errs53 = errors;
                            if (!(
                              typeof data17 == 'number' &&
                              !(data17 % 1) &&
                              !isNaN(data17)
                            )) {
                              validate13.errors = [
                                {
                                  instancePath: instancePath + '/total',
                                  schemaPath: '#/properties/total/type',
                                  keyword: 'type',
                                  params: { type: 'integer' },
                                  message: 'must be integer',
                                },
                              ];
                              return false;
                            }
                            if (errors === _errs53) {
                              if (typeof data17 == 'number') {
                                if (data17 < 0 || isNaN(data17)) {
                                  validate13.errors = [
                                    {
                                      instancePath: instancePath + '/total',
                                      schemaPath: '#/properties/total/minimum',
                                      keyword: 'minimum',
                                      params: { comparison: '>=', limit: 0 },
                                      message: 'must be >= 0',
                                    },
                                  ];
                                  return false;
                                }
                              }
                            }
                            var valid0 = _errs53 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate13.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate13.errors = vErrors;
  return errors === 0;
}
export const validateVolumes = validate16;
const schema19 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ShellVolumes',
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    labels: { type: 'array', items: { type: 'string' } },
    unavailableCount: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: ['labels', 'complete', 'unavailableCount'],
};
function validate16(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.labels === undefined && (missing0 = 'labels')) ||
        (data.complete === undefined && (missing0 = 'complete')) ||
        (data.unavailableCount === undefined && (missing0 = 'unavailableCount'))
      ) {
        validate16.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'complete' ||
            key0 === 'labels' ||
            key0 === 'unavailableCount'
          )) {
            validate16.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.complete !== undefined) {
            const _errs2 = errors;
            if (typeof data.complete !== 'boolean') {
              validate16.errors = [
                {
                  instancePath: instancePath + '/complete',
                  schemaPath: '#/properties/complete/type',
                  keyword: 'type',
                  params: { type: 'boolean' },
                  message: 'must be boolean',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.labels !== undefined) {
              let data1 = data.labels;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs6 = errors;
                    if (typeof data1[i0] !== 'string') {
                      validate16.errors = [
                        {
                          instancePath: instancePath + '/labels/' + i0,
                          schemaPath: '#/properties/labels/items/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate16.errors = [
                    {
                      instancePath: instancePath + '/labels',
                      schemaPath: '#/properties/labels/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.unavailableCount !== undefined) {
                let data3 = data.unavailableCount;
                const _errs8 = errors;
                if (!(
                  typeof data3 == 'number' &&
                  !(data3 % 1) &&
                  !isNaN(data3)
                )) {
                  validate16.errors = [
                    {
                      instancePath: instancePath + '/unavailableCount',
                      schemaPath: '#/properties/unavailableCount/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs8) {
                  if (typeof data3 == 'number') {
                    if (data3 < 0 || isNaN(data3)) {
                      validate16.errors = [
                        {
                          instancePath: instancePath + '/unavailableCount',
                          schemaPath: '#/properties/unavailableCount/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate16.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate16.errors = vErrors;
  return errors === 0;
}
export const validateShell = validate17;
const schema20 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ShellState',
  type: 'object',
  properties: {
    activeTab: { type: 'integer', format: 'uint', minimum: 0 },
    height: { type: 'integer', format: 'uint32', minimum: 0 },
    maximized: { type: 'boolean' },
    previewOpen: { type: 'boolean' },
    previewWidth: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    sidebarOpen: { type: 'boolean' },
    sidebarWidth: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    tabs: { type: 'array', items: { type: 'string' } },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    width: { type: 'integer', format: 'uint32', minimum: 0 },
    x: { type: ['integer', 'null'], format: 'int32' },
    y: { type: ['integer', 'null'], format: 'int32' },
  },
  additionalProperties: false,
  required: [
    'version',
    'tabs',
    'activeTab',
    'sidebarWidth',
    'previewWidth',
    'sidebarOpen',
    'previewOpen',
    'width',
    'height',
    'maximized',
  ],
};
function validate17(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.tabs === undefined && (missing0 = 'tabs')) ||
        (data.activeTab === undefined && (missing0 = 'activeTab')) ||
        (data.sidebarWidth === undefined && (missing0 = 'sidebarWidth')) ||
        (data.previewWidth === undefined && (missing0 = 'previewWidth')) ||
        (data.sidebarOpen === undefined && (missing0 = 'sidebarOpen')) ||
        (data.previewOpen === undefined && (missing0 = 'previewOpen')) ||
        (data.width === undefined && (missing0 = 'width')) ||
        (data.height === undefined && (missing0 = 'height')) ||
        (data.maximized === undefined && (missing0 = 'maximized'))
      ) {
        validate17.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema20.properties, key0)) {
            validate17.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.activeTab !== undefined) {
            let data0 = data.activeTab;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate17.errors = [
                {
                  instancePath: instancePath + '/activeTab',
                  schemaPath: '#/properties/activeTab/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 < 0 || isNaN(data0)) {
                  validate17.errors = [
                    {
                      instancePath: instancePath + '/activeTab',
                      schemaPath: '#/properties/activeTab/minimum',
                      keyword: 'minimum',
                      params: { comparison: '>=', limit: 0 },
                      message: 'must be >= 0',
                    },
                  ];
                  return false;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.height !== undefined) {
              let data1 = data.height;
              const _errs4 = errors;
              if (!(
                typeof data1 == 'number' &&
                !(data1 % 1) &&
                !isNaN(data1)
              )) {
                validate17.errors = [
                  {
                    instancePath: instancePath + '/height',
                    schemaPath: '#/properties/height/type',
                    keyword: 'type',
                    params: { type: 'integer' },
                    message: 'must be integer',
                  },
                ];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == 'number') {
                  if (data1 < 0 || isNaN(data1)) {
                    validate17.errors = [
                      {
                        instancePath: instancePath + '/height',
                        schemaPath: '#/properties/height/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.maximized !== undefined) {
                const _errs6 = errors;
                if (typeof data.maximized !== 'boolean') {
                  validate17.errors = [
                    {
                      instancePath: instancePath + '/maximized',
                      schemaPath: '#/properties/maximized/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.previewOpen !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.previewOpen !== 'boolean') {
                    validate17.errors = [
                      {
                        instancePath: instancePath + '/previewOpen',
                        schemaPath: '#/properties/previewOpen/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.previewWidth !== undefined) {
                    let data4 = data.previewWidth;
                    const _errs10 = errors;
                    if (!(
                      typeof data4 == 'number' &&
                      !(data4 % 1) &&
                      !isNaN(data4)
                    )) {
                      validate17.errors = [
                        {
                          instancePath: instancePath + '/previewWidth',
                          schemaPath: '#/properties/previewWidth/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs10) {
                      if (typeof data4 == 'number') {
                        if (data4 > 65535 || isNaN(data4)) {
                          validate17.errors = [
                            {
                              instancePath: instancePath + '/previewWidth',
                              schemaPath: '#/properties/previewWidth/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 65535 },
                              message: 'must be <= 65535',
                            },
                          ];
                          return false;
                        } else {
                          if (data4 < 0 || isNaN(data4)) {
                            validate17.errors = [
                              {
                                instancePath: instancePath + '/previewWidth',
                                schemaPath: '#/properties/previewWidth/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sidebarOpen !== undefined) {
                      const _errs12 = errors;
                      if (typeof data.sidebarOpen !== 'boolean') {
                        validate17.errors = [
                          {
                            instancePath: instancePath + '/sidebarOpen',
                            schemaPath: '#/properties/sidebarOpen/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.sidebarWidth !== undefined) {
                        let data6 = data.sidebarWidth;
                        const _errs14 = errors;
                        if (!(
                          typeof data6 == 'number' &&
                          !(data6 % 1) &&
                          !isNaN(data6)
                        )) {
                          validate17.errors = [
                            {
                              instancePath: instancePath + '/sidebarWidth',
                              schemaPath: '#/properties/sidebarWidth/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs14) {
                          if (typeof data6 == 'number') {
                            if (data6 > 65535 || isNaN(data6)) {
                              validate17.errors = [
                                {
                                  instancePath: instancePath + '/sidebarWidth',
                                  schemaPath:
                                    '#/properties/sidebarWidth/maximum',
                                  keyword: 'maximum',
                                  params: { comparison: '<=', limit: 65535 },
                                  message: 'must be <= 65535',
                                },
                              ];
                              return false;
                            } else {
                              if (data6 < 0 || isNaN(data6)) {
                                validate17.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/sidebarWidth',
                                    schemaPath:
                                      '#/properties/sidebarWidth/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 0 },
                                    message: 'must be >= 0',
                                  },
                                ];
                                return false;
                              }
                            }
                          }
                        }
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.tabs !== undefined) {
                          let data7 = data.tabs;
                          const _errs16 = errors;
                          if (errors === _errs16) {
                            if (Array.isArray(data7)) {
                              var valid1 = true;
                              const len0 = data7.length;
                              for (let i0 = 0; i0 < len0; i0++) {
                                const _errs18 = errors;
                                if (typeof data7[i0] !== 'string') {
                                  validate17.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/tabs/' + i0,
                                      schemaPath:
                                        '#/properties/tabs/items/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    },
                                  ];
                                  return false;
                                }
                                var valid1 = _errs18 === errors;
                                if (!valid1) {
                                  break;
                                }
                              }
                            } else {
                              validate17.errors = [
                                {
                                  instancePath: instancePath + '/tabs',
                                  schemaPath: '#/properties/tabs/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.version !== undefined) {
                            let data9 = data.version;
                            const _errs20 = errors;
                            if (!(
                              typeof data9 == 'number' &&
                              !(data9 % 1) &&
                              !isNaN(data9)
                            )) {
                              validate17.errors = [
                                {
                                  instancePath: instancePath + '/version',
                                  schemaPath: '#/properties/version/type',
                                  keyword: 'type',
                                  params: { type: 'integer' },
                                  message: 'must be integer',
                                },
                              ];
                              return false;
                            }
                            if (errors === _errs20) {
                              if (typeof data9 == 'number') {
                                if (data9 > 255 || isNaN(data9)) {
                                  validate17.errors = [
                                    {
                                      instancePath: instancePath + '/version',
                                      schemaPath:
                                        '#/properties/version/maximum',
                                      keyword: 'maximum',
                                      params: { comparison: '<=', limit: 255 },
                                      message: 'must be <= 255',
                                    },
                                  ];
                                  return false;
                                } else {
                                  if (data9 < 0 || isNaN(data9)) {
                                    validate17.errors = [
                                      {
                                        instancePath: instancePath + '/version',
                                        schemaPath:
                                          '#/properties/version/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      },
                                    ];
                                    return false;
                                  }
                                }
                              }
                            }
                            var valid0 = _errs20 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.width !== undefined) {
                              let data10 = data.width;
                              const _errs22 = errors;
                              if (!(
                                typeof data10 == 'number' &&
                                !(data10 % 1) &&
                                !isNaN(data10)
                              )) {
                                validate17.errors = [
                                  {
                                    instancePath: instancePath + '/width',
                                    schemaPath: '#/properties/width/type',
                                    keyword: 'type',
                                    params: { type: 'integer' },
                                    message: 'must be integer',
                                  },
                                ];
                                return false;
                              }
                              if (errors === _errs22) {
                                if (typeof data10 == 'number') {
                                  if (data10 < 0 || isNaN(data10)) {
                                    validate17.errors = [
                                      {
                                        instancePath: instancePath + '/width',
                                        schemaPath:
                                          '#/properties/width/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      },
                                    ];
                                    return false;
                                  }
                                }
                              }
                              var valid0 = _errs22 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.x !== undefined) {
                                let data11 = data.x;
                                const _errs24 = errors;
                                if (
                                  !(
                                    typeof data11 == 'number' &&
                                    !(data11 % 1) &&
                                    !isNaN(data11)
                                  ) &&
                                  data11 !== null
                                ) {
                                  validate17.errors = [
                                    {
                                      instancePath: instancePath + '/x',
                                      schemaPath: '#/properties/x/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema20.properties.x.type,
                                      },
                                      message: 'must be integer,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs24 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.y !== undefined) {
                                  let data12 = data.y;
                                  const _errs26 = errors;
                                  if (
                                    !(
                                      typeof data12 == 'number' &&
                                      !(data12 % 1) &&
                                      !isNaN(data12)
                                    ) &&
                                    data12 !== null
                                  ) {
                                    validate17.errors = [
                                      {
                                        instancePath: instancePath + '/y',
                                        schemaPath: '#/properties/y/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema20.properties.y.type,
                                        },
                                        message: 'must be integer,null',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs26 === errors;
                                } else {
                                  var valid0 = true;
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate17.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate17.errors = vErrors;
  return errors === 0;
}
export const validateStatus = validate18;
const schema21 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'FoundationStatus',
  type: 'object',
  properties: {
    appVersion: { type: 'string' },
    profile: { type: 'string' },
    queueCapacity: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    requestId: { type: 'string' },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    workerCount: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'version',
    'requestId',
    'appVersion',
    'profile',
    'queueCapacity',
    'workerCount',
  ],
};
function validate18(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.requestId === undefined && (missing0 = 'requestId')) ||
        (data.appVersion === undefined && (missing0 = 'appVersion')) ||
        (data.profile === undefined && (missing0 = 'profile')) ||
        (data.queueCapacity === undefined && (missing0 = 'queueCapacity')) ||
        (data.workerCount === undefined && (missing0 = 'workerCount'))
      ) {
        validate18.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'appVersion' ||
            key0 === 'profile' ||
            key0 === 'queueCapacity' ||
            key0 === 'requestId' ||
            key0 === 'version' ||
            key0 === 'workerCount'
          )) {
            validate18.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.appVersion !== undefined) {
            const _errs2 = errors;
            if (typeof data.appVersion !== 'string') {
              validate18.errors = [
                {
                  instancePath: instancePath + '/appVersion',
                  schemaPath: '#/properties/appVersion/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.profile !== undefined) {
              const _errs4 = errors;
              if (typeof data.profile !== 'string') {
                validate18.errors = [
                  {
                    instancePath: instancePath + '/profile',
                    schemaPath: '#/properties/profile/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.queueCapacity !== undefined) {
                let data2 = data.queueCapacity;
                const _errs6 = errors;
                if (!(
                  typeof data2 == 'number' &&
                  !(data2 % 1) &&
                  !isNaN(data2)
                )) {
                  validate18.errors = [
                    {
                      instancePath: instancePath + '/queueCapacity',
                      schemaPath: '#/properties/queueCapacity/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 > 65535 || isNaN(data2)) {
                      validate18.errors = [
                        {
                          instancePath: instancePath + '/queueCapacity',
                          schemaPath: '#/properties/queueCapacity/maximum',
                          keyword: 'maximum',
                          params: { comparison: '<=', limit: 65535 },
                          message: 'must be <= 65535',
                        },
                      ];
                      return false;
                    } else {
                      if (data2 < 0 || isNaN(data2)) {
                        validate18.errors = [
                          {
                            instancePath: instancePath + '/queueCapacity',
                            schemaPath: '#/properties/queueCapacity/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.requestId !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.requestId !== 'string') {
                    validate18.errors = [
                      {
                        instancePath: instancePath + '/requestId',
                        schemaPath: '#/properties/requestId/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.version !== undefined) {
                    let data4 = data.version;
                    const _errs10 = errors;
                    if (!(
                      typeof data4 == 'number' &&
                      !(data4 % 1) &&
                      !isNaN(data4)
                    )) {
                      validate18.errors = [
                        {
                          instancePath: instancePath + '/version',
                          schemaPath: '#/properties/version/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs10) {
                      if (typeof data4 == 'number') {
                        if (data4 > 255 || isNaN(data4)) {
                          validate18.errors = [
                            {
                              instancePath: instancePath + '/version',
                              schemaPath: '#/properties/version/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 255 },
                              message: 'must be <= 255',
                            },
                          ];
                          return false;
                        } else {
                          if (data4 < 0 || isNaN(data4)) {
                            validate18.errors = [
                              {
                                instancePath: instancePath + '/version',
                                schemaPath: '#/properties/version/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.workerCount !== undefined) {
                      let data5 = data.workerCount;
                      const _errs12 = errors;
                      if (!(
                        typeof data5 == 'number' &&
                        !(data5 % 1) &&
                        !isNaN(data5)
                      )) {
                        validate18.errors = [
                          {
                            instancePath: instancePath + '/workerCount',
                            schemaPath: '#/properties/workerCount/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs12) {
                        if (typeof data5 == 'number') {
                          if (data5 > 255 || isNaN(data5)) {
                            validate18.errors = [
                              {
                                instancePath: instancePath + '/workerCount',
                                schemaPath: '#/properties/workerCount/maximum',
                                keyword: 'maximum',
                                params: { comparison: '<=', limit: 255 },
                                message: 'must be <= 255',
                              },
                            ];
                            return false;
                          } else {
                            if (data5 < 0 || isNaN(data5)) {
                              validate18.errors = [
                                {
                                  instancePath: instancePath + '/workerCount',
                                  schemaPath:
                                    '#/properties/workerCount/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate18.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate18.errors = vErrors;
  return errors === 0;
}
export const validateError = validate19;
const schema22 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ApiError',
  type: 'object',
  properties: {
    code: { $ref: '#/definitions/ErrorCode' },
    message: { type: 'string' },
    retryable: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['code', 'message', 'retryable'],
  definitions: {
    ErrorCode: {
      type: 'string',
      enum: ['InvalidRequest', 'Forbidden', 'Busy', 'Cancelled', 'Internal'],
    },
  },
};
const schema23 = {
  type: 'string',
  enum: ['InvalidRequest', 'Forbidden', 'Busy', 'Cancelled', 'Internal'],
};
function validate19(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.code === undefined && (missing0 = 'code')) ||
        (data.message === undefined && (missing0 = 'message')) ||
        (data.retryable === undefined && (missing0 = 'retryable'))
      ) {
        validate19.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'code' ||
            key0 === 'message' ||
            key0 === 'retryable'
          )) {
            validate19.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.code !== undefined) {
            let data0 = data.code;
            const _errs2 = errors;
            if (typeof data0 !== 'string') {
              validate19.errors = [
                {
                  instancePath: instancePath + '/code',
                  schemaPath: '#/definitions/ErrorCode/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            if (!(
              data0 === 'InvalidRequest' ||
              data0 === 'Forbidden' ||
              data0 === 'Busy' ||
              data0 === 'Cancelled' ||
              data0 === 'Internal'
            )) {
              validate19.errors = [
                {
                  instancePath: instancePath + '/code',
                  schemaPath: '#/definitions/ErrorCode/enum',
                  keyword: 'enum',
                  params: { allowedValues: schema23.enum },
                  message: 'must be equal to one of the allowed values',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.message !== undefined) {
              const _errs5 = errors;
              if (typeof data.message !== 'string') {
                validate19.errors = [
                  {
                    instancePath: instancePath + '/message',
                    schemaPath: '#/properties/message/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.retryable !== undefined) {
                const _errs7 = errors;
                if (typeof data.retryable !== 'boolean') {
                  validate19.errors = [
                    {
                      instancePath: instancePath + '/retryable',
                      schemaPath: '#/properties/retryable/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate19.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate19.errors = vErrors;
  return errors === 0;
}
export const validateTaskManager = validate20;
const schema24 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'TaskManagerStatus',
  type: 'object',
  properties: {
    events: { type: 'array', items: { $ref: '#/definitions/TaskEvent' } },
    jobs: { type: 'array', items: { $ref: '#/definitions/JobView' } },
    latestSequence: { type: 'string' },
    resyncRequired: { type: 'boolean' },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
  },
  additionalProperties: false,
  required: ['version', 'latestSequence', 'resyncRequired', 'jobs', 'events'],
  definitions: {
    JobFailure: {
      type: 'string',
      enum: [
        'Cancelled',
        'Transient',
        'Permanent',
        'WorkerPanicked',
        'DependencyFailed',
      ],
    },
    JobKind: {
      type: 'string',
      enum: [
        'DirectoryScan',
        'Thumbnail',
        'Metadata',
        'Copy',
        'Move',
        'Delete',
        'Hash',
        'SearchIndex',
        'DiskUsage',
        'DuplicateDetection',
        'ArchiveExtraction',
      ],
    },
    JobPriority: {
      type: 'string',
      enum: ['Background', 'Normal', 'High', 'Interactive'],
    },
    JobState: {
      type: 'string',
      enum: [
        'Queued',
        'Waiting',
        'Running',
        'Cancelling',
        'PauseRequested',
        'Paused',
        'RetryWaiting',
        'Succeeded',
        'Failed',
        'Cancelled',
      ],
    },
    JobView: {
      type: 'object',
      properties: {
        attempt: {
          type: 'integer',
          format: 'uint16',
          maximum: 65535,
          minimum: 0,
        },
        completed: { type: 'string' },
        error: {
          anyOf: [{ $ref: '#/definitions/JobFailure' }, { type: 'null' }],
        },
        id: { type: 'string' },
        kind: { $ref: '#/definitions/JobKind' },
        pauseSupported: { type: 'boolean' },
        priority: { $ref: '#/definitions/JobPriority' },
        state: { $ref: '#/definitions/JobState' },
        total: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: [
        'id',
        'kind',
        'priority',
        'state',
        'completed',
        'attempt',
        'pauseSupported',
      ],
    },
    TaskEvent: {
      type: 'object',
      properties: {
        job: { $ref: '#/definitions/JobView' },
        removed: { type: 'boolean' },
        sequence: { type: 'string' },
      },
      additionalProperties: false,
      required: ['removed', 'sequence', 'job'],
    },
  },
};
const schema25 = {
  type: 'object',
  properties: {
    job: { $ref: '#/definitions/JobView' },
    removed: { type: 'boolean' },
    sequence: { type: 'string' },
  },
  additionalProperties: false,
  required: ['removed', 'sequence', 'job'],
};
const schema26 = {
  type: 'object',
  properties: {
    attempt: { type: 'integer', format: 'uint16', maximum: 65535, minimum: 0 },
    completed: { type: 'string' },
    error: { anyOf: [{ $ref: '#/definitions/JobFailure' }, { type: 'null' }] },
    id: { type: 'string' },
    kind: { $ref: '#/definitions/JobKind' },
    pauseSupported: { type: 'boolean' },
    priority: { $ref: '#/definitions/JobPriority' },
    state: { $ref: '#/definitions/JobState' },
    total: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: [
    'id',
    'kind',
    'priority',
    'state',
    'completed',
    'attempt',
    'pauseSupported',
  ],
};
const schema27 = {
  type: 'string',
  enum: [
    'Cancelled',
    'Transient',
    'Permanent',
    'WorkerPanicked',
    'DependencyFailed',
  ],
};
const schema28 = {
  type: 'string',
  enum: [
    'DirectoryScan',
    'Thumbnail',
    'Metadata',
    'Copy',
    'Move',
    'Delete',
    'Hash',
    'SearchIndex',
    'DiskUsage',
    'DuplicateDetection',
    'ArchiveExtraction',
  ],
};
const schema29 = {
  type: 'string',
  enum: ['Background', 'Normal', 'High', 'Interactive'],
};
const schema30 = {
  type: 'string',
  enum: [
    'Queued',
    'Waiting',
    'Running',
    'Cancelling',
    'PauseRequested',
    'Paused',
    'RetryWaiting',
    'Succeeded',
    'Failed',
    'Cancelled',
  ],
};
function validate22(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.priority === undefined && (missing0 = 'priority')) ||
        (data.state === undefined && (missing0 = 'state')) ||
        (data.completed === undefined && (missing0 = 'completed')) ||
        (data.attempt === undefined && (missing0 = 'attempt')) ||
        (data.pauseSupported === undefined && (missing0 = 'pauseSupported'))
      ) {
        validate22.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema26.properties, key0)) {
            validate22.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.attempt !== undefined) {
            let data0 = data.attempt;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate22.errors = [
                {
                  instancePath: instancePath + '/attempt',
                  schemaPath: '#/properties/attempt/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 > 65535 || isNaN(data0)) {
                  validate22.errors = [
                    {
                      instancePath: instancePath + '/attempt',
                      schemaPath: '#/properties/attempt/maximum',
                      keyword: 'maximum',
                      params: { comparison: '<=', limit: 65535 },
                      message: 'must be <= 65535',
                    },
                  ];
                  return false;
                } else {
                  if (data0 < 0 || isNaN(data0)) {
                    validate22.errors = [
                      {
                        instancePath: instancePath + '/attempt',
                        schemaPath: '#/properties/attempt/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.completed !== undefined) {
              const _errs4 = errors;
              if (typeof data.completed !== 'string') {
                validate22.errors = [
                  {
                    instancePath: instancePath + '/completed',
                    schemaPath: '#/properties/completed/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.error !== undefined) {
                let data2 = data.error;
                const _errs6 = errors;
                const _errs7 = errors;
                let valid1 = false;
                const _errs8 = errors;
                if (typeof data2 !== 'string') {
                  const err0 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/definitions/JobFailure/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  };
                  if (vErrors === null) {
                    vErrors = [err0];
                  } else {
                    vErrors.push(err0);
                  }
                  errors++;
                }
                if (!(
                  data2 === 'Cancelled' ||
                  data2 === 'Transient' ||
                  data2 === 'Permanent' ||
                  data2 === 'WorkerPanicked' ||
                  data2 === 'DependencyFailed'
                )) {
                  const err1 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/definitions/JobFailure/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema27.enum },
                    message: 'must be equal to one of the allowed values',
                  };
                  if (vErrors === null) {
                    vErrors = [err1];
                  } else {
                    vErrors.push(err1);
                  }
                  errors++;
                }
                var _valid0 = _errs8 === errors;
                valid1 = valid1 || _valid0;
                if (!valid1) {
                  const _errs11 = errors;
                  if (data2 !== null) {
                    const err2 = {
                      instancePath: instancePath + '/error',
                      schemaPath: '#/properties/error/anyOf/1/type',
                      keyword: 'type',
                      params: { type: 'null' },
                      message: 'must be null',
                    };
                    if (vErrors === null) {
                      vErrors = [err2];
                    } else {
                      vErrors.push(err2);
                    }
                    errors++;
                  }
                  var _valid0 = _errs11 === errors;
                  valid1 = valid1 || _valid0;
                }
                if (!valid1) {
                  const err3 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/properties/error/anyOf',
                    keyword: 'anyOf',
                    params: {},
                    message: 'must match a schema in anyOf',
                  };
                  if (vErrors === null) {
                    vErrors = [err3];
                  } else {
                    vErrors.push(err3);
                  }
                  errors++;
                  validate22.errors = vErrors;
                  return false;
                } else {
                  errors = _errs7;
                  if (vErrors !== null) {
                    if (_errs7) {
                      vErrors.length = _errs7;
                    } else {
                      vErrors = null;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.id !== undefined) {
                  const _errs13 = errors;
                  if (typeof data.id !== 'string') {
                    validate22.errors = [
                      {
                        instancePath: instancePath + '/id',
                        schemaPath: '#/properties/id/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs13 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.kind !== undefined) {
                    let data4 = data.kind;
                    const _errs15 = errors;
                    if (typeof data4 !== 'string') {
                      validate22.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/definitions/JobKind/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    if (!(
                      data4 === 'DirectoryScan' ||
                      data4 === 'Thumbnail' ||
                      data4 === 'Metadata' ||
                      data4 === 'Copy' ||
                      data4 === 'Move' ||
                      data4 === 'Delete' ||
                      data4 === 'Hash' ||
                      data4 === 'SearchIndex' ||
                      data4 === 'DiskUsage' ||
                      data4 === 'DuplicateDetection' ||
                      data4 === 'ArchiveExtraction'
                    )) {
                      validate22.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/definitions/JobKind/enum',
                          keyword: 'enum',
                          params: { allowedValues: schema28.enum },
                          message: 'must be equal to one of the allowed values',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs15 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.pauseSupported !== undefined) {
                      const _errs18 = errors;
                      if (typeof data.pauseSupported !== 'boolean') {
                        validate22.errors = [
                          {
                            instancePath: instancePath + '/pauseSupported',
                            schemaPath: '#/properties/pauseSupported/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs18 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.priority !== undefined) {
                        let data6 = data.priority;
                        const _errs20 = errors;
                        if (typeof data6 !== 'string') {
                          validate22.errors = [
                            {
                              instancePath: instancePath + '/priority',
                              schemaPath: '#/definitions/JobPriority/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        if (!(
                          data6 === 'Background' ||
                          data6 === 'Normal' ||
                          data6 === 'High' ||
                          data6 === 'Interactive'
                        )) {
                          validate22.errors = [
                            {
                              instancePath: instancePath + '/priority',
                              schemaPath: '#/definitions/JobPriority/enum',
                              keyword: 'enum',
                              params: { allowedValues: schema29.enum },
                              message:
                                'must be equal to one of the allowed values',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs20 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.state !== undefined) {
                          let data7 = data.state;
                          const _errs23 = errors;
                          if (typeof data7 !== 'string') {
                            validate22.errors = [
                              {
                                instancePath: instancePath + '/state',
                                schemaPath: '#/definitions/JobState/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          if (!(
                            data7 === 'Queued' ||
                            data7 === 'Waiting' ||
                            data7 === 'Running' ||
                            data7 === 'Cancelling' ||
                            data7 === 'PauseRequested' ||
                            data7 === 'Paused' ||
                            data7 === 'RetryWaiting' ||
                            data7 === 'Succeeded' ||
                            data7 === 'Failed' ||
                            data7 === 'Cancelled'
                          )) {
                            validate22.errors = [
                              {
                                instancePath: instancePath + '/state',
                                schemaPath: '#/definitions/JobState/enum',
                                keyword: 'enum',
                                params: { allowedValues: schema30.enum },
                                message:
                                  'must be equal to one of the allowed values',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs23 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.total !== undefined) {
                            let data8 = data.total;
                            const _errs26 = errors;
                            if (typeof data8 !== 'string' && data8 !== null) {
                              validate22.errors = [
                                {
                                  instancePath: instancePath + '/total',
                                  schemaPath: '#/properties/total/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema26.properties.total.type,
                                  },
                                  message: 'must be string,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs26 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate22.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate22.errors = vErrors;
  return errors === 0;
}
function validate21(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.removed === undefined && (missing0 = 'removed')) ||
        (data.sequence === undefined && (missing0 = 'sequence')) ||
        (data.job === undefined && (missing0 = 'job'))
      ) {
        validate21.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'job' || key0 === 'removed' || key0 === 'sequence')) {
            validate21.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.job !== undefined) {
            const _errs2 = errors;
            if (
              !validate22(data.job, {
                instancePath: instancePath + '/job',
                parentData: data,
                parentDataProperty: 'job',
                rootData,
              })
            ) {
              vErrors =
                vErrors === null
                  ? validate22.errors
                  : vErrors.concat(validate22.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.removed !== undefined) {
              const _errs3 = errors;
              if (typeof data.removed !== 'boolean') {
                validate21.errors = [
                  {
                    instancePath: instancePath + '/removed',
                    schemaPath: '#/properties/removed/type',
                    keyword: 'type',
                    params: { type: 'boolean' },
                    message: 'must be boolean',
                  },
                ];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.sequence !== undefined) {
                const _errs5 = errors;
                if (typeof data.sequence !== 'string') {
                  validate21.errors = [
                    {
                      instancePath: instancePath + '/sequence',
                      schemaPath: '#/properties/sequence/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate21.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate21.errors = vErrors;
  return errors === 0;
}
function validate20(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.latestSequence === undefined && (missing0 = 'latestSequence')) ||
        (data.resyncRequired === undefined && (missing0 = 'resyncRequired')) ||
        (data.jobs === undefined && (missing0 = 'jobs')) ||
        (data.events === undefined && (missing0 = 'events'))
      ) {
        validate20.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'events' ||
            key0 === 'jobs' ||
            key0 === 'latestSequence' ||
            key0 === 'resyncRequired' ||
            key0 === 'version'
          )) {
            validate20.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.events !== undefined) {
            let data0 = data.events;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate21(data0[i0], {
                      instancePath: instancePath + '/events/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate21.errors
                        : vErrors.concat(validate21.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate20.errors = [
                  {
                    instancePath: instancePath + '/events',
                    schemaPath: '#/properties/events/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.jobs !== undefined) {
              let data2 = data.jobs;
              const _errs5 = errors;
              if (errors === _errs5) {
                if (Array.isArray(data2)) {
                  var valid2 = true;
                  const len1 = data2.length;
                  for (let i1 = 0; i1 < len1; i1++) {
                    const _errs7 = errors;
                    if (
                      !validate22(data2[i1], {
                        instancePath: instancePath + '/jobs/' + i1,
                        parentData: data2,
                        parentDataProperty: i1,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate22.errors
                          : vErrors.concat(validate22.errors);
                      errors = vErrors.length;
                    }
                    var valid2 = _errs7 === errors;
                    if (!valid2) {
                      break;
                    }
                  }
                } else {
                  validate20.errors = [
                    {
                      instancePath: instancePath + '/jobs',
                      schemaPath: '#/properties/jobs/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.latestSequence !== undefined) {
                const _errs8 = errors;
                if (typeof data.latestSequence !== 'string') {
                  validate20.errors = [
                    {
                      instancePath: instancePath + '/latestSequence',
                      schemaPath: '#/properties/latestSequence/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.resyncRequired !== undefined) {
                  const _errs10 = errors;
                  if (typeof data.resyncRequired !== 'boolean') {
                    validate20.errors = [
                      {
                        instancePath: instancePath + '/resyncRequired',
                        schemaPath: '#/properties/resyncRequired/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs10 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.version !== undefined) {
                    let data6 = data.version;
                    const _errs12 = errors;
                    if (!(
                      typeof data6 == 'number' &&
                      !(data6 % 1) &&
                      !isNaN(data6)
                    )) {
                      validate20.errors = [
                        {
                          instancePath: instancePath + '/version',
                          schemaPath: '#/properties/version/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs12) {
                      if (typeof data6 == 'number') {
                        if (data6 > 255 || isNaN(data6)) {
                          validate20.errors = [
                            {
                              instancePath: instancePath + '/version',
                              schemaPath: '#/properties/version/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 255 },
                              message: 'must be <= 255',
                            },
                          ];
                          return false;
                        } else {
                          if (data6 < 0 || isNaN(data6)) {
                            validate20.errors = [
                              {
                                instancePath: instancePath + '/version',
                                schemaPath: '#/properties/version/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs12 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate20.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate20.errors = vErrors;
  return errors === 0;
}
