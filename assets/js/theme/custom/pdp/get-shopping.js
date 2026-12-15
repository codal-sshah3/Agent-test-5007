import $ from 'jquery';
import 'regenerator-runtime/runtime';

export default class B2BRequest_async { 

    getB2BShoppingLists(token){
           
        return $.ajax({
            async: true,
            crossDomain: true,
            url: 'https://api-b2b.bigcommerce.com/api/v2/shoppinglists?isShowAll=1',
            method: 'GET',
            headers: {
              Accept: 'application/json',
              authToken: token
            }
          })
    }

    createB2BShoppingLists(token, list){
        return $.ajax({
            async: true,
            crossDomain: true,
            url: 'https://api-b2b.bigcommerce.com/api/v2/shoppinglists',
            method: 'POST',
            data: '{"name":"'+list+'","description":"Description of '+list+'","status": "0"}',
            headers: {
              Accept: 'application/json',
              authToken: token
            }
          })
    }
    addB2BShoppingListItem(token, listid, pid, vid){
        return $.ajax({
            async: true,
            crossDomain: true,
            url: 'https://api-b2b.bigcommerce.com/api/v2/shoppinglists/items',
            method: 'POST',
            data: '{"id":"'+listid.replace("id-", "")+'","items":[{"productId":"'+pid+'","variantId":"'+vid+'","qty":"1" }], "checkAddStatus": true}',
            headers: {
              Accept: 'application/json',
              authToken: token
            }
          })
    }
    deleteShoppingList(token, shoppingListId){
          return $.ajax({
            async: true,
            crossDomain: true,
            url: `https://api-b2b.bigcommerce.com/api/v2/shoppinglists/${shoppingListId}`,
            method: 'DELETE',
            headers: {
              Accept: 'application/json',
              authToken: token
            }
          })
    }
}
