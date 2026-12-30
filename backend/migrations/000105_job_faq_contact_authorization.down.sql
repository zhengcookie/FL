UPDATE faq
SET answer = '企业需要先发起联络申请，经你同意后才会看到；未同意之前，企业只能看到脱敏后的简历卡。', updated_at = CURRENT_TIMESTAMP
WHERE category_id IN (SELECT id FROM faq_category WHERE code = 'job')
  AND question = '投递后企业什么时候能看到我的联系方式？'
  AND answer = '投递成功后，该企业就能查看你的联系方式，无需另行申请。即使简历未公开，投递也会授权该企业查看。';

UPDATE faq
SET answer = '在「我的投递」里撤回。撤回会连带撤销你已经给出的联络授权。', updated_at = CURRENT_TIMESTAMP
WHERE category_id IN (SELECT id FROM faq_category WHERE code = 'job')
  AND question = '怎么撤回投递？'
  AND answer = '在「我的投递」中找到状态为「投递中」的职位，点击「撤回」。默认只撤回投递，企业仍可查看你的联系方式。如需同时取消授权，请勾选「一并撤回对该企业的联系方式授权」，再点击「确认撤回」。';
